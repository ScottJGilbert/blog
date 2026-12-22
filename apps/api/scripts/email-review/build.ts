/**
 * Builds a page for reviewing the emails: every email as the real renderer produces it, at phone / tablet / desktop widths,
 * with comments pinned to elements and one button that copies them all as Markdown.
 *
 *   pnpm --filter @blog/api email-review [out-dir]        (default: apps/api/.email-review, not committed)
 *
 * The result is a folder of static files (index.html is the page). Nothing is sent and no database is needed.
 */
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readingMinutes, type EmbedPreviews } from "@blog/content";
import { kitchenSink } from "../../../../packages/content/test/fixtures";
import { SEED_POSTS } from "../../../../packages/db/src/seed-content";
import type { Logger } from "../../src/logger";
import { resetPasswordEmail, verifyEmail } from "../../src/services/mailer/templates";
import { createEmbedLoader } from "../../src/services/newsletter/embeds";
import { contentFromPost, previewHtml, renderNewsletterHtml } from "../../src/services/newsletter/render";
import { stressTest } from "./stress-test";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] ?? path.join(here, "../../.email-review"));
const demoDir = path.join(here, "../../../web/public/demo");

const SITE = "https://blog.example.com";
const config = { siteUrl: SITE, siteDomain: "blog.scottgilbert.dev", newsletterPostalAddress: "Example Street 1|12345 Sampletown" };

interface Email {
  id: string;
  name: string;
  subject: string;
  html: string;
}

/** The real embed previews, fetched as for a newsletter (behind a proxy set NODE_USE_ENV_PROXY=1); their pictures become files of the page. Offline, embeds show as boxes with a link. */
const pictures = new Map<string, Buffer>();
const loader = createEmbedLoader(
  { fetch, logger: { warn: (o: object, m: string) => console.warn(m, o) } as unknown as Logger },
  {
    storeObject: async (buf: Buffer) => {
      const name = `embed-${createHash("sha1").update(buf).digest("hex").slice(0, 10)}.${buf[0] === 0xff ? "jpg" : "png"}`;
      pictures.set(name, buf);
      return { key: name, url: `${SITE}/embeds/${name}`, mime: "", sizeBytes: buf.length, width: 0, height: 0 };
    },
  } as unknown as Parameters<typeof createEmbedLoader>[1],
);
let known: EmbedPreviews = {};

async function newsletter(id: string, name: string, subject: string, content: unknown, preheader?: string): Promise<Email> {
  const { embeds } = await loader.previews(content, known);
  known = { ...known, ...embeds };
  return { id, name, subject, html: previewHtml(renderNewsletterHtml(config, { subject, preheader, content, embeds })) };
}

function fromPost(slug: string, name: string): Promise<Email> {
  const post = SEED_POSTS.find((p) => p.slug === slug);
  if (!post) throw new Error(`No seed post "${slug}"`);
  const content = contentFromPost(
    {
      ...post,
      coverImageUrl: post.cover?.url ?? null,
      coverImageAlt: post.cover?.alt ?? null,
      publishedAt: post.publishedAt ? new Date(post.publishedAt) : null,
      readingMinutes: readingMinutes(post.content),
      authorName: "Scott Gilbert",
    },
    SITE,
  );
  return newsletter(slug, name, post.title, content);
}

const link = `${SITE}/verify-email?token=eyJhbGciOiJIUzI1NiJ9.c2FtcGxlLXRva2VuLWZvci10aGUtcmV2aWV3LXBhZ2U.pQ3vK9xT2mR7wL5n`;
const transactional = (id: string, name: string, r: { subject: string; html: string }): Email => ({ id, name, subject: r.subject, html: r.html });

const emails: Email[] = [
  await fromPost("trail-notes-three-days-in-the-cascades", "Post: travel"),
  await fromPost("hybrid-search-fusing-full-text-and-vectors", "Post: engineering"),
  await fromPost("weeknight-mushroom-ragu", "Post: recipe"),
  await newsletter("kitchen-sink", "Every block type", "Building a Blog Platform", kitchenSink),
  await newsletter("stress-test", "Stress test", "Stress test", stressTest),
  transactional("verify-email", "Confirm email", verifyEmail({ ...config, name: "Sam", url: link })),
  transactional("reset-password", "Reset password", resetPasswordEmail({ ...config, name: "Sam", url: link.replace("verify-email", "reset-password") })),
];

/** Pictures come from files next to the page: it has to work without network access. */
const STAND_INS: Record<string, string> = {
  "https://img.example.com/photo.jpg": "ridge-mist.webp",
  "https://img.example.com/captioned.png": "overlapping-lights.webp",
};
function localImages(html: string): string {
  return html.replace(/(<img\b[^>]*?\bsrc=")([^"]*)"/g, (_, pre: string, src: string) => {
    if (src.startsWith(`${SITE}/demo/`)) return `${pre}../img/${src.slice(`${SITE}/demo/`.length)}"`;
    for (const dir of ["email", "embeds"]) if (src.startsWith(`${SITE}/${dir}/`)) return `${pre}../img/${src.slice(`${SITE}/${dir}/`.length)}"`;
    if (src.startsWith("https://img.youtube.com/")) return `${pre}../img/video.svg"`;
    const file = STAND_INS[src];
    if (!file) throw new Error(`No local stand-in for the image ${src}`);
    return `${pre}../img/${file}"`;
  });
}

const bridge = await readFile(path.join(here, "bridge.js"), "utf8");
const page = await readFile(path.join(here, "page.html"), "utf8");

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, "emails"), { recursive: true });
await cp(demoDir, path.join(out, "img"), { recursive: true });
await cp(path.join(demoDir, "../email"), path.join(out, "img"), { recursive: true });
for (const [name, bytes] of pictures) await writeFile(path.join(out, "img", name), bytes);
await cp(path.join(here, "video.svg"), path.join(out, "img/video.svg"));
for (const e of emails) {
  // the email itself is untouched: the script is only how the page and the frame talk to each other
  await writeFile(path.join(out, "emails", `${e.id}.html`), localImages(e.html).replace("</body>", () => `<script data-review>${bridge}</script></body>`));
}
const data = JSON.stringify(emails.map(({ id, name, subject }) => ({ id, name, subject }))).replaceAll("<", "\\u003c");
await writeFile(path.join(out, "index.html"), page.replace("/*EMAILS*/[]", () => data).replace("/*ROUND*/", createHash("sha1").update(emails.map((e) => e.html).join()).digest("hex").slice(0, 8)));
console.log(`${emails.length} emails → ${out}`);
