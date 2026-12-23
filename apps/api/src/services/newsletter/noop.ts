import type { Logger } from "../../logger";
import type { BounceReport, CampaignStats, NewsletterProvider, TestCampaignInput } from "./provider";

/** Used when LISTMONK_URL is not configured: logs and does nothing. Callers should surface "not configured" in the admin UI. */
export class NoopProvider implements NewsletterProvider {
  readonly kind = "noop";

  constructor(private readonly logger?: Logger) {}

  async subscriptionStatus(_email: string): Promise<"not_subscribed"> {
    return "not_subscribed";
  }
  async subscribe(_email: string, _name?: string): Promise<void> {
    this.logger?.debug("[newsletter:noop] subscribe skipped (no newsletter provider configured)");
  }
  async unsubscribe(_email: string): Promise<void> {
    this.logger?.debug("[newsletter:noop] unsubscribe skipped");
  }
  async eraseSubscriber(_email: string): Promise<void> {
    this.logger?.debug("[newsletter:noop] eraseSubscriber skipped");
  }
  async subscriberCount(): Promise<number> {
    return 0;
  }
  async manageUrl(): Promise<string | null> {
    return null;
  }
  async recordBounce(_report: BounceReport): Promise<void> {
    this.logger?.debug("[newsletter:noop] recordBounce skipped");
  }
  async sendCampaign(input: { subject: string; html: string; preheader?: string; name: string }): Promise<{ campaignId: string }> {
    this.logger?.warn(`[newsletter:noop] campaign "${input.name}" NOT sent: no newsletter provider configured (set LISTMONK_URL)`);
    return { campaignId: "noop" };
  }
  async testCampaign(_input: TestCampaignInput): Promise<void> {
    this.logger?.warn("[newsletter:noop] test campaign NOT sent: no newsletter provider configured");
  }
  async campaignStats(_campaignId: string): Promise<CampaignStats> {
    return { sent: 0, toSend: 0, views: 0, clicks: 0, bounces: 0, status: "noop" };
  }
}
