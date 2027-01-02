import { RESIZED_WIDTHS } from "@blog/shared";
import { describe, expect, it } from "vitest";
import imageLoader from "@/lib/image-loader";
import { imageSource } from "@/lib/image-source";
import { DEVICE_WIDTHS, THUMBNAIL_WIDTHS } from "@/lib/image-widths";

const KEY = "media/2026/12/0b8f6a52-6f0e-4c39-9d3e-0c1f0f0a7a11.jpg";
const BLOB = `https://abc123.public.blob.vercel-storage.com/${KEY}`;

describe("imageSource and the next/image loader", () => {
  it("asks the API for smaller versions of uploads only", () => {
    for (const url of [BLOB, `/api/media/files/${KEY}`]) {
      expect(imageSource(url)).toEqual({ src: url, unoptimized: false });
      expect(imageLoader({ src: url, width: 640 })).toBe(`/api/media/resized/640/${KEY}`);
    }
    for (const url of ["/demo/ridge-mist.webp", "https://example.com/a.jpg", `https://example.com/${KEY}`, BLOB.replace(".jpg", ".gif"), `${BLOB}?x=1`]) {
      expect(imageSource(url)).toEqual({ src: url, unoptimized: true });
      expect(imageLoader({ src: url, width: 640 })).toBe(url);
    }
  });

  it("drops anything that isn't a web address", () => {
    for (const url of ["javascript:alert(1)", "data:image/png;base64,AAAA", "//evil.example/a.jpg", "/\\evil.example/a.jpg", "nonsense"]) expect(imageSource(url).src).toBe("");
  });

  it("only uses widths the API serves", () => {
    expect([...THUMBNAIL_WIDTHS, ...DEVICE_WIDTHS]).toEqual([...RESIZED_WIDTHS]);
  });
});
