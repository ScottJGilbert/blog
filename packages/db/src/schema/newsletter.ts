import type { EmbedPreviews } from "@blog/content";
import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { post } from "./posts";
import type { LexicalJson } from "./types";

export const NEWSLETTER_STATUSES = ["draft", "scheduled", "sending", "sent", "failed"] as const;
export const newsletterStatus = pgEnum("newsletter_status", NEWSLETTER_STATUSES);
export type NewsletterStatus = (typeof NEWSLETTER_STATUSES)[number];

export type NewsletterStats = {
  sent?: number;
  views?: number;
  clicks?: number;
  bounces?: number;
  toSend?: number;
  [k: string]: unknown;
};

/** Newsletters composed on the blog. Subscribers are NOT stored here: listmonk is the only subscriber store. */
export const newsletter = pgTable(
  "newsletter",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subject: text("subject").notNull(),
    preheader: text("preheader"),
    postId: uuid("post_id").references(() => post.id, { onDelete: "set null" }),
    content: jsonb("content").$type<LexicalJson>(),
    /** What the embeds in `content` show in the email (texts, titles, stored stills), fetched once so that every render is the same. */
    embeds: jsonb("embeds").$type<EmbedPreviews>(),
    /** Rendered snapshot (email target) taken at preview/send time. */
    html: text("html").notNull().default(""),
    status: newsletterStatus("status").notNull().default("draft"),
    listmonkCampaignId: integer("listmonk_campaign_id"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    stats: jsonb("stats").$type<NewsletterStats>(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("newsletter_status_idx").on(t.status, t.scheduledFor),
    index("newsletter_post_idx").on(t.postId),
    check("newsletter_scheduled_has_date", sql`${t.status} <> 'scheduled' OR ${t.scheduledFor} IS NOT NULL`),
  ],
);
