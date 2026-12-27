/** The address is blocklisted at the provider (bounces, a spam complaint, or the admin's decision): it is never re-enabled silently. */
export class SubscriberBlockedError extends Error {
  readonly name = "SubscriberBlockedError";
}

export interface BounceReport {
  email: string;
  type: "hard" | "soft" | "complaint";
  at: Date;
}

export interface CampaignStats {
  sent: number;
  toSend: number;
  views: number;
  clicks: number;
  bounces: number;
  /** provider-specific status string, e.g. listmonk "running" / "finished" */
  status?: string;
}

export type TestCampaignInput = { subject: string; to: string } & ({ campaignId: string; html?: undefined } | { html: string; campaignId?: undefined });

/** Newsletter backend and the only subscriber store (listmonk in production, no-op otherwise). */
export interface NewsletterProvider {
  /** "listmonk" | "noop". Lets callers surface a "not configured" warning. */
  readonly kind: string;
  /** Is this address on our list? `blocked`: bounced or reported as spam, no campaign will reach it. */
  subscriptionStatus(email: string): Promise<"subscribed" | "not_subscribed" | "blocked">;
  /** Put the address on our list (again). The caller has verified that the reader owns it. Throws `SubscriberBlockedError`. */
  subscribe(email: string, name?: string): Promise<void>;
  /** Unsubscribe from our list only; other lists are left alone. Unknown addresses are ignored. */
  unsubscribe(email: string): Promise<void>;
  /** Right to erasure: forget the address, except for lists that are not ours. Unknown addresses are ignored. */
  eraseSubscriber(email: string): Promise<void>;
  /** People a campaign to our list would reach. */
  subscriberCount(): Promise<number>;
  /** Where the admin manages subscribers, or null. */
  manageUrl(): Promise<string | null>;
  /** Report an undeliverable address or a spam complaint. Unknown addresses are ignored. */
  recordBounce(report: BounceReport): Promise<void>;
  /** Create AND start a campaign. */
  sendCampaign(input: { subject: string; html: string; preheader?: string; name: string }): Promise<{ campaignId: string }>;
  /** Send a test copy of an existing campaign (`campaignId`) or of raw `html` to one address. */
  testCampaign(input: TestCampaignInput): Promise<void>;
  campaignStats(campaignId: string): Promise<CampaignStats>;
  /** Optional (additive): start an already created campaign again, e.g. after a failed start. */
  startCampaign?(campaignId: string): Promise<void>;
}
