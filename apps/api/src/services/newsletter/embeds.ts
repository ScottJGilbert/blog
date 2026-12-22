import { isValidFigmaId, isValidTweetId, isValidYouTubeId, type EmbedPreview, type EmbedPreviews } from "@blog/content";
import type { Deps } from "../../deps";
import type { createMediaService, ExternalizeResult } from "../media";
import { framed, videoStill, type Still } from "./stills";

/**
 * What the embeds of a newsletter look like. Mail clients strip iframes, so the texts, titles and pictures are fetched here,
 * from the documented oEmbed services of X, YouTube and Figma, and drawn by `@blog/content`.
 *
 * Best effort: an embed that cannot be fetched (deleted, private, service down) has no preview and shows as a box with a link.
 */
type Media = ReturnType<typeof createMediaService>;
type Source = "tweet" | "youtube" | "figma";
interface Embed {
  type: Source;
  id: string;
}

const TIMEOUT_MS = 5_000;
const MAX_PICTURE_BYTES = 8 * 1024 * 1024;
const VALID: Record<Source, { field: string; ok: (id: unknown) => id is string }> = {
  tweet: { field: "id", ok: isValidTweetId },
  youtube: { field: "videoID", ok: isValidYouTubeId },
  figma: { field: "documentID", ok: isValidFigmaId },
};

const keyOf = (e: Embed) => `${e.type}:${e.id}`;

export function findEmbeds(content: unknown): Embed[] {
  const found = new Map<string, Embed>();
  const stack: unknown[] = [content];
  while (stack.length) {
    const n = stack.pop();
    if (Array.isArray(n)) for (const c of n) stack.push(c);
    if (typeof n !== "object" || n === null || Array.isArray(n)) continue;
    const node = n as Record<string, unknown>;
    const source = typeof node.type === "string" && Object.hasOwn(VALID, node.type) ? (node.type as Source) : null;
    if (source) {
      const id = node[VALID[source].field];
      if (VALID[source].ok(id)) found.set(`${source}:${id}`, { type: source, id });
    }
    stack.push(node.children, node.root);
  }
  return [...found.values()];
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…" };
const decode = (s: string): string =>
  s.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (all, dec?: string, hex?: string, name?: string) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? all;
    const code = dec ? Number(dec) : parseInt(hex!, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });

/** Take X's `<blockquote><p>text</p>&mdash; Name (@handle) <a href>date</a></blockquote>` apart. The renderer escapes the pieces. */
export function parsePost(o: { html?: unknown; author_name?: unknown }): EmbedPreview | null {
  if (typeof o.html !== "string") return null;
  const m = /<p[^>]*>([\s\S]*?)<\/p>([\s\S]*?)<a\b[^>]*>([^<]*)<\/a>\s*<\/blockquote>/i.exec(o.html);
  if (!m) return null;
  const handle = /\((@\w{1,30})\)\s*$/.exec(decode(m[2]!).trim())?.[1];
  if (!handle) return null;
  const text: Array<{ text: string; href?: string }> = [];
  let href: string | undefined;
  for (const [token] of m[1]!.matchAll(/<[^>]*>|[^<]+/g)) {
    if (/^<br\b/i.test(token)) text.push({ text: "\n" });
    else if (/^<a\b/i.test(token)) href = decode(/\bhref="([^"]*)"/i.exec(token)?.[1] ?? "") || undefined;
    else if (/^<\/a/i.test(token)) href = undefined;
    else if (!token.startsWith("<")) {
      // the address of an attached picture or page is glued to the last word
      const glued = href && /^(https?:|pic\.)/.test(token) && /\S$/.test(text.at(-1)?.text ?? "");
      if (glued) text.push({ text: " " });
      text.push({ text: decode(token), ...(href ? { href } : {}) });
    }
  }
  if (text.length === 0) return null;
  return { kind: "post", author: typeof o.author_name === "string" && o.author_name ? o.author_name : handle, handle, date: decode(m[3]!).trim(), text };
}

export function createEmbedLoader(deps: Pick<Deps, "fetch" | "logger">, media: Media) {
  async function get(url: string | URL): Promise<Response> {
    const res = await deps.fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "error" });
    if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
    return res;
  }
  async function oembed(endpoint: string, url: string, params: Record<string, string> = {}): Promise<Record<string, unknown>> {
    return (await get(`${endpoint}?${new URLSearchParams({ url, ...params })}`)).json() as Promise<Record<string, unknown>>;
  }
  async function picture(url: string | URL): Promise<Buffer> {
    const res = await get(url);
    if (Number(res.headers.get("content-length") ?? 0) > MAX_PICTURE_BYTES) throw new Error("picture is too large");
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_PICTURE_BYTES) throw new Error("picture is too large");
    return buf;
  }

  async function load(e: Embed, files: ExternalizeResult["files"]): Promise<EmbedPreview | null> {
    if (e.type === "tweet") return parsePost(await oembed("https://publish.x.com/oembed", `https://x.com/i/status/${e.id}`, { omit_script: "1", dnt: "true" }));

    const info =
      e.type === "youtube"
        ? await oembed("https://www.youtube.com/oembed", `https://www.youtube.com/watch?v=${e.id}`, { format: "json" })
        : await oembed("https://www.figma.com/api/oembed", `https://www.figma.com/file/${e.id}`);
    if (typeof info.title !== "string" || !info.title) return null;
    const preview: Extract<EmbedPreview, { kind: "picture" }> = { kind: "picture", title: info.title };
    if (e.type === "youtube" && typeof info.author_name === "string") preview.by = info.author_name;
    try {
      const still = e.type === "youtube" ? await youtubeStill(e.id) : await figmaStill(info.thumbnail_url);
      const file = await media.storeObject(still.bytes);
      files.push({ ...file, alt: `Email preview: ${info.title}`.slice(0, 300) });
      preview.image = { src: file.url, width: still.width, height: still.height };
    } catch (err) {
      deps.logger.warn({ embed: keyOf(e), err: err instanceof Error ? err.message : String(err) }, "no picture for an embed");
    }
    return preview;
  }

  async function youtubeStill(id: string): Promise<Still> {
    // the sharp one does not exist for every video
    const large = await picture(`https://img.youtube.com/vi/${id}/maxresdefault.jpg`).catch(() => null);
    return videoStill(large ?? (await picture(`https://img.youtube.com/vi/${id}/hqdefault.jpg`)));
  }

  /** Figma's picture is WebP and its address expires, so the email needs a copy. */
  async function figmaStill(address: unknown): Promise<Still> {
    const url = new URL(String(address));
    if (url.protocol !== "https:" || !url.hostname.endsWith(".figma.com")) throw new Error("unexpected address for the picture");
    return framed(await picture(url));
  }

  return {
    /** `known` plus what is missing in it, without what `content` no longer uses. New files are in storage, their rows are not inserted yet. */
    async previews(content: unknown, known: EmbedPreviews | null): Promise<{ embeds: EmbedPreviews; files: ExternalizeResult["files"]; changed: boolean }> {
      const embeds: EmbedPreviews = {};
      const files: ExternalizeResult["files"] = [];
      let changed = false;
      await Promise.all(
        findEmbeds(content).map(async (e) => {
          const key = keyOf(e);
          if (known && Object.hasOwn(known, key)) {
            embeds[key] = known[key]!;
            return;
          }
          try {
            const preview = await load(e, files);
            if (!preview) return;
            embeds[key] = preview;
            changed = true;
          } catch (err) {
            deps.logger.warn({ embed: key, err: err instanceof Error ? err.message : String(err) }, "no preview for an embed");
          }
        }),
      );
      return { embeds, files, changed };
    },
  };
}
