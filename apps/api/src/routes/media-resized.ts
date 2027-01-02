import { eq, media } from "@blog/db";
import { RESIZED_WIDTHS } from "@blog/shared";
import { Router } from "express";
import { buffer } from "node:stream/consumers";
import type { Deps } from "../deps";
import { notFound } from "../errors";
import type { MediaRow } from "../services/media";

const WIDTHS: readonly string[] = RESIZED_WIDTHS.map(String);
const MONTH = 31 * 24 * 60 * 60;

async function readOriginal(deps: Deps, row: MediaRow): Promise<Buffer> {
  if (deps.storage.open) {
    const obj = await deps.storage.open(row.key);
    if (!obj) throw new Error("the stored file is missing");
    return buffer(obj.stream);
  }
  const res = await deps.fetch(row.url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`storage answered ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** A WebP at most `width` wide, or null for an animation (resizing would keep only its first frame). */
async function resize(original: Buffer, width: number): Promise<Buffer | null> {
  const { default: sharp } = await import("sharp"); // native module: loaded when first needed
  const image = sharp(original);
  if (((await image.metadata()).pages ?? 1) > 1) return null;
  return image.rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
}

/**
 * `GET /media/resized/:width/*key` — an uploaded picture, made smaller. Only pictures of the media library and only the widths of
 * `RESIZED_WIDTHS`, without a query string, so nobody can make us fetch other addresses or fill the CDN with versions. The CDN
 * keeps the result; what can't be resized is redirected to the original.
 */
export function mediaResizedRouter(deps: Deps): Router {
  const router = Router();
  router.get("/media/resized/:width/*key", async (req, res) => {
    if (!WIDTHS.includes(req.params.width) || req.originalUrl.includes("?")) throw notFound();
    const width = Number(req.params.width);
    const key = (req.params.key as unknown as string[]).join("/");
    const [row] = await deps.db.select().from(media).where(eq(media.key, key)).limit(1);
    if (!row) throw notFound();

    let small: Buffer | null = null;
    let failed = false;
    try {
      small = await resize(await readOriginal(deps, row), width);
    } catch (err) {
      failed = true;
      deps.logger.warn({ err, key, width }, "could not resize a picture; sending the original");
    }
    res.set("cache-control", failed ? "no-store" : `public, max-age=${MONTH}, s-maxage=${MONTH}, immutable`);
    if (!small) return res.redirect(302, row.url);
    res.set({ "content-type": "image/webp", "content-security-policy": "default-src 'none'; sandbox", "content-disposition": "inline" });
    res.send(small);
  });
  return router;
}
