import { mediaKey } from "./image-source";

/** next/image's loader (next.config.ts): uploaded pictures come resized from the API, anything else as it is. */
export default function imageLoader({ src, width }: { src: string; width: number }): string {
  const key = mediaKey(src);
  return key ? `/api/media/resized/${width}/${key}` : src;
}
