import { eq, media, newsletter } from "@blog/db";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { findEmbeds, parsePost } from "../../src/services/newsletter/embeds";
import { buildTestApp, type TestApp } from "../helpers";
import { API, adminSession, doc, type Admin } from "./helpers";

const POST = {
  author_name: "jack",
  html: '<blockquote class="twitter-tweet"><p lang="en" dir="ltr">just &amp; setting<br>up <a href="https://x.com/hashtag/a?src=hash&amp;ref=1">#a</a> word<a href="https://t.co/x">https://t.co/x</a></p>&mdash; jack (d) (@jack) <a href="https://x.com/jack/status/20">March 21, 2006</a></blockquote>\n\n',
};
const FIGMA_PICTURE = "https://api-cdn.figma.com/resize/thumbnails/1?signature=2";

let t: TestApp;
let admin: Admin;
let calls: string[] = [];
let routes: Record<string, () => Response> = {};
const picture = () => sharp({ create: { width: 800, height: 209, channels: 3, background: "#d5bff6" } }).webp().toBuffer();

const embeds = (...nodes: unknown[]) => ({ root: { ...doc("x").root, children: [...doc("Hi").root.children, ...nodes] } });
const tweet = { type: "tweet", version: 1, format: "", id: "20" };
const video = { type: "youtube", version: 1, format: "", videoID: "dQw4w9WgXcQ" };
const file = { type: "figma", version: 1, format: "", documentID: "AbCdEfGhIjKlMnOpQrStUv" };
const create = async (content: unknown) => (await admin.agent.post(`${API}/newsletters`).send({ subject: "s", content }).expect(201)).body.data;

beforeAll(async () => {
  t = await buildTestApp({
    deps: {
      fetch: (async (input: string | URL) => {
        const url = String(input);
        calls.push(url);
        const hit = Object.entries(routes).find(([prefix]) => url.startsWith(prefix));
        return hit ? hit[1]() : new Response("no", { status: 404 });
      }) as typeof fetch,
    },
  });
});
afterAll(() => t.close());
beforeEach(async () => {
  await t.reset();
  admin = await adminSession(t);
  calls = [];
  const webp = new Uint8Array(await picture());
  routes = {
    "https://publish.x.com/oembed": () => Response.json(POST),
    "https://www.youtube.com/oembed": () => Response.json({ title: "A video", author_name: "A channel" }),
    "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg": () => new Response(webp),
    "https://www.figma.com/api/oembed": () => Response.json({ title: "A file", thumbnail_url: FIGMA_PICTURE }),
    [FIGMA_PICTURE]: () => new Response(webp),
  };
});

describe("embed previews", () => {
  it("takes a post apart", () => {
    expect(parsePost(POST)).toEqual({
      kind: "post",
      author: "jack",
      handle: "@jack",
      date: "March 21, 2006",
      text: [{ text: "just & setting" }, { text: "\n" }, { text: "up " }, { text: "#a", href: "https://x.com/hashtag/a?src=hash&ref=1" }, { text: " word" }, { text: " " }, { text: "https://t.co/x", href: "https://t.co/x" }],
    });
    for (const html of ["", "<p>x</p>", "<script>", undefined]) expect(parsePost({ html })).toBeNull();
  });

  it("finds each embed once, wherever it is, and only with a valid id", () => {
    const nested = { type: "layout-item", children: [video, { type: "tweet", id: "../x" }] };
    expect(findEmbeds(embeds(video, nested, tweet)).map((e) => `${e.type}:${e.id}`).sort()).toEqual(["tweet:20", "youtube:dQw4w9WgXcQ"]);
  });

  it("are fetched on save, stored as pictures mail clients can show, and not fetched again", async () => {
    const n = await create(embeds(tweet, video, file));
    for (const s of ["just &amp; setting", "@jack", "A video", "A channel", "A file", "Open in Figma"]) expect(n.html).toContain(s);
    const rows = await t.db.select().from(media);
    expect(rows.map((r) => r.mime).sort()).toEqual(["image/jpeg", "image/png"]);
    expect(rows.every((r) => r.width === 1136 && r.height === 639)).toBe(true);
    for (const r of rows) expect(n.html).toContain(r.url);

    const before = calls.length;
    await admin.agent.patch(`${API}/newsletters/${n.id}`).send({ subject: "t" }).expect(200);
    const preview = (await admin.agent.post(`${API}/newsletters/${n.id}/preview`).expect(200)).body.data.html;
    expect(preview).toContain("just &amp; setting");
    expect(calls).toHaveLength(before);
  });

  it("an embed that cannot be fetched is a box with a link, and is tried again for the preview", async () => {
    const working = routes;
    routes = {};
    const n = await create(embeds(tweet, file));
    expect(n.html).toContain("View post on X");
    expect(n.html).toContain("View the Figma file");
    routes = working;
    const preview = (await admin.agent.post(`${API}/newsletters/${n.id}/preview`).expect(200)).body.data.html;
    expect(preview).toContain("just &amp; setting");
    const [row] = await t.db.select().from(newsletter).where(eq(newsletter.id, n.id));
    expect(Object.keys(row!.embeds!).sort()).toEqual(["figma:AbCdEfGhIjKlMnOpQrStUv", "tweet:20"]);
  });

  it("only takes Figma's picture from Figma, and shows the file without one otherwise", async () => {
    routes["https://www.figma.com/api/oembed"] = () => Response.json({ title: "A file", thumbnail_url: "https://evil.example/figma.com" });
    const n = await create(embeds(file));
    expect(n.html).toContain("A file");
    expect(calls.some((c) => c.includes("evil.example"))).toBe(false);
    expect(t.storage.objects.size).toBe(0);
  });

  it("a stored picture cannot be deleted by accident", async () => {
    await create(embeds(file));
    const [row] = await t.db.select().from(media);
    await admin.agent.delete(`${API}/media/${row!.id}`).expect(409);
  });
});
