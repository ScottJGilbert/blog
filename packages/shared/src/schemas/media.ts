import { z } from "zod";
import { IsoDateSchema, PaginationQuerySchema, UuidSchema } from "./common";

export const MediaSchema = z.object({
  id: UuidSchema,
  key: z.string(),
  url: z.string(),
  mime: z.string(),
  sizeBytes: z.number().int().min(0),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  alt: z.string().nullable(),
  uploadedBy: z.string().nullable(),
  createdAt: IsoDateSchema,
});
export const ListMediaQuerySchema = PaginationQuerySchema;
export const UpdateMediaInputSchema = z.object({ alt: z.string().trim().max(300).nullable() });
/** multipart/form-data fields besides the `file` part */
export const UploadMediaFieldsSchema = z.object({ alt: z.string().trim().max(300).optional() });

/** Widths `GET /media/resized/:width/*key` serves: a fixed list, so a picture has only so many versions. The web app's `next/image` asks for these. */
export const RESIZED_WIDTHS = [128, 256, 400, 640, 828, 1200, 1600] as const;

export type Media = z.infer<typeof MediaSchema>;
export type ListMediaQuery = z.output<typeof ListMediaQuerySchema>;
export type ListMediaQueryInput = z.input<typeof ListMediaQuerySchema>;
export type UpdateMediaInput = z.infer<typeof UpdateMediaInputSchema>;
