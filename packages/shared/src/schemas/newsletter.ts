import { z } from "zod";
import {
  EmailSchema,
  IsoDateSchema,
  LexicalContentSchema,
  NewsletterStatusSchema,
  PaginationQuerySchema,
  SubscriptionStatusSchema,
  UuidSchema,
} from "./common";

// ----- signed-in readers ---------------------------------------------------------------------------------------------
export const SubscriptionSchema = z.object({ status: SubscriptionStatusSchema });
export const SetSubscriptionInputSchema = z.object({ subscribed: z.boolean() });

// ----- admin ---------------------------------------------------------------------------------------------------------
/** `GET /admin/subscribers`: the subscribers themselves live in listmonk only. */
export const AudienceSchema = z.object({
  /** false when no newsletter provider (listmonk) is configured */
  configured: z.boolean(),
  /** People a campaign would reach; null when listmonk is not configured or did not answer. */
  subscribers: z.number().int().min(0).nullable(),
  /** The subscriber list in listmonk's own admin. */
  manageUrl: z.string().nullable(),
});

export const NewsletterStatsSchema = z.looseObject({
  sent: z.number().optional(),
  toSend: z.number().optional(),
  views: z.number().optional(),
  clicks: z.number().optional(),
  bounces: z.number().optional(),
});

export const NewsletterSummarySchema = z.object({
  id: UuidSchema,
  subject: z.string(),
  preheader: z.string().nullable(),
  postId: UuidSchema.nullable(),
  status: NewsletterStatusSchema,
  listmonkCampaignId: z.number().int().nullable(),
  scheduledFor: IsoDateSchema.nullable(),
  sentAt: IsoDateSchema.nullable(),
  stats: NewsletterStatsSchema.nullable(),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});

export const NewsletterSchema = NewsletterSummarySchema.extend({
  content: LexicalContentSchema.nullable(),
  /** rendered snapshot (email target) */
  html: z.string(),
});

export const ListNewslettersQuerySchema = PaginationQuerySchema.extend({
  status: NewsletterStatusSchema.optional(),
});

export const CreateNewsletterInputSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  preheader: z.string().trim().max(300).nullable().optional(),
  /** create pre-filled from this post */
  postId: UuidSchema.nullable().optional(),
  content: LexicalContentSchema.nullable().optional(),
});
export const UpdateNewsletterInputSchema = CreateNewsletterInputSchema.omit({ postId: true }).partial().extend({
  postId: UuidSchema.nullable().optional(),
});
export const NewsletterPreviewSchema = z.object({ html: z.string() });
export const TestNewsletterResultSchema = z.object({
  sent: z.boolean(),
  provider: z.enum(["listmonk", "noop"]),
  warning: z.string().nullable(),
});
export type TestNewsletterResult = z.infer<typeof TestNewsletterResultSchema>;

export const TestNewsletterInputSchema = z.object({ email: EmailSchema });
export const ScheduleNewsletterInputSchema = z.object({ scheduledFor: IsoDateSchema });
export const SendNewsletterResultSchema = z.object({
  newsletter: NewsletterSchema,
  /** which provider handled it; `noop` = nothing was actually delivered */
  provider: z.enum(["listmonk", "noop"]),
  /** admin-facing warning, e.g. "listmonk is not configured; nothing was sent" */
  warning: z.string().nullable(),
});

export type Subscription = z.infer<typeof SubscriptionSchema>;
export type SetSubscriptionInput = z.infer<typeof SetSubscriptionInputSchema>;
export type Audience = z.infer<typeof AudienceSchema>;
export type NewsletterStats = z.infer<typeof NewsletterStatsSchema>;
export type NewsletterSummary = z.infer<typeof NewsletterSummarySchema>;
export type Newsletter = z.infer<typeof NewsletterSchema>;
export type ListNewslettersQuery = z.output<typeof ListNewslettersQuerySchema>;
export type ListNewslettersQueryInput = z.input<typeof ListNewslettersQuerySchema>;
export type CreateNewsletterInput = z.output<typeof CreateNewsletterInputSchema>;
export type CreateNewsletterInputInput = z.input<typeof CreateNewsletterInputSchema>;
export type UpdateNewsletterInput = z.output<typeof UpdateNewsletterInputSchema>;
export type UpdateNewsletterInputInput = z.input<typeof UpdateNewsletterInputSchema>;
export type NewsletterPreview = z.infer<typeof NewsletterPreviewSchema>;
export type TestNewsletterInput = z.infer<typeof TestNewsletterInputSchema>;
export type ScheduleNewsletterInput = z.infer<typeof ScheduleNewsletterInputSchema>;
export type SendNewsletterResult = z.infer<typeof SendNewsletterResultSchema>;
