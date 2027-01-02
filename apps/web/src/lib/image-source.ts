/** Keys the API gives uploads (`storeObject` in apps/api). No GIFs: a resized one would stop moving. */
const MEDIA_KEY = /^media\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(?:jpe?g|png|webp|avif)$/;
const LOCAL_FILES = "/api/media/files/";

/** Storage key of an uploaded picture the API can resize, from its URL (Vercel Blob, or the local storage driver). */
export function mediaKey(url: string): string | null {
  let key: string;
  if (url.startsWith(LOCAL_FILES)) key = url.slice(LOCAL_FILES.length);
  else {
    if (!URL.canParse(url)) return null;
    const u = new URL(url);
    if (u.protocol !== "https:" || !u.hostname.endsWith(".blob.vercel-storage.com") || u.search) return null;
    key = u.pathname.slice(1);
  }
  return MEDIA_KEY.test(key) ? key : null;
}

/** Props for a next/image of `url`: resized for uploads; other pictures are rendered as they are. */
export function imageSource(url: string): { src: string; unoptimized: boolean } {
  // Site-relative path. `/\\host` is read by browsers as `//host` (protocol-relative), so it is not a path.
  const isPath = url.startsWith("/") && !url.startsWith("//") && !url.includes("\\");
  // Only http(s) images: `javascript:`, `data:` etc. never reach an <img>, og:image or JSON-LD.
  if (!isPath && !(URL.canParse(url) && /^https?:$/.test(new URL(url).protocol))) return { src: "", unoptimized: true };
  return { src: url, unoptimized: mediaKey(url) === null };
}
