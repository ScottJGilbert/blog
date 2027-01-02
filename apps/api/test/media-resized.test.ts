import { media } from "@blog/db";
import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildTestApp, type TestApp } from "./helpers";

describe("GET /media/resized/:width/*key", () => {
  let t: TestApp;
  const outbound = vi.fn<typeof fetch>();
  const photo = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#3a7" } });

  async function add(name: string, body: Buffer, mime = "image/jpeg") {
    const key = `media/2026/12/${name}`;
    const { url } = await t.storage.put(key, body, { contentType: mime });
    await t.db.insert(media).values({ key, url, mime, sizeBytes: body.length });
    return { key, url };
  }
  const get = (width: number | string, key: string) => request(t.app).get(`/api/media/resized/${width}/${key}`);

  beforeAll(async () => {
    t = await buildTestApp({ deps: { fetch: outbound } });
  });
  afterAll(() => t.close());

  it("sends a smaller WebP that the CDN may keep, never enlarged", async () => {
    const { key } = await add("wide.jpg", await photo(2000, 1000).jpeg().toBuffer());
    const res = await get(400, key).expect(200);
    expect(res.headers["content-type"]).toBe("image/webp");
    expect(res.headers["cache-control"]).toMatch(/s-maxage=\d+/);
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect(await sharp(res.body).metadata()).toMatchObject({ format: "webp", width: 400, height: 200 });

    const tiny = await add("tiny.png", await photo(90, 60).png().toBuffer(), "image/png");
    expect(await sharp((await get(640, tiny.key).expect(200)).body).metadata()).toMatchObject({ width: 90, height: 60 });
  });

  it("turns photos the way the camera was held", async () => {
    const { key } = await add("turned.jpg", await photo(1000, 500).jpeg().withMetadata({ orientation: 6 }).toBuffer());
    expect(await sharp((await get(256, key).expect(200)).body).metadata()).toMatchObject({ width: 256, height: 512 });
  });

  it("refuses other widths, query strings and files outside the media library", async () => {
    const { key } = await add("limits.jpg", await photo(500, 500).jpeg().toBuffer());
    await t.storage.put("media/2026/12/unlisted.jpg", await photo(500, 500).jpeg().toBuffer(), { contentType: "image/jpeg" });
    await get(401, key).expect(404);
    await get("400.0", key).expect(404); // the same size under another address
    await request(t.app).get(`/api/media/resized/400/${key}?v=2`).expect(404);
    await get(400, "media/2026/12/unlisted.jpg").expect(404);
    expect(outbound).not.toHaveBeenCalled();
  });

  it("redirects to the original when it can't be resized", async () => {
    const broken = await add("broken.jpg", Buffer.from("not a picture"));
    const res = await get(400, broken.key).expect(302);
    expect(res.headers.location).toBe(broken.url);
    expect(res.headers["cache-control"]).toBe("no-store");

    const frames = await sharp([await photo(20, 20).png().toBuffer(), await sharp({ create: { width: 20, height: 20, channels: 3, background: "#f00" } }).png().toBuffer()], { join: { animated: true } }).webp().toBuffer();
    const moving = await add("moving.webp", frames, "image/webp");
    expect((await get(400, moving.key).expect(302)).headers.location).toBe(moving.url);
  });

  it("downloads the original from its stored address when the storage can't open files (Vercel Blob)", async () => {
    const { key, url } = await add("blob.jpg", await photo(900, 900).jpeg().toBuffer());
    const body = t.storage.objects.get(key)!.body;
    outbound.mockResolvedValueOnce(new Response(new Uint8Array(body)));
    Object.assign(t.storage, { open: undefined });
    try {
      expect(await sharp((await get(128, key).expect(200)).body).metadata()).toMatchObject({ width: 128 });
      expect(outbound.mock.calls[0]![0]).toBe(url);
    } finally {
      delete (t.storage as Partial<TestApp["storage"]>).open; // back to the class's own
    }
  });
});
