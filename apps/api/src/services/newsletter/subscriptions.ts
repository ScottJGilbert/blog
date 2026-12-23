import type { Audience, Subscription } from "@blog/shared";
import type { Deps } from "../../deps";
import { HttpError, conflict } from "../../errors";
import { SubscriberBlockedError } from "./provider";

type Reader = { email: string; name?: string | null };

/**
 * Newsletter subscriptions of signed-in readers. listmonk is the ONLY subscriber store: nothing is copied into our database,
 * so every read and write here goes to the provider and there is nothing to synchronise.
 */
export function createSubscriptionsService(deps: Deps) {
  const provider = deps.newsletter;
  const unavailable = provider.kind === "noop";

  /** The provider is the source of truth: when it fails we say so, rather than guess a status. */
  async function ask<T>(what: string, run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (err) {
      if (err instanceof SubscriberBlockedError) {
        throw conflict("Emails to your address bounced or were reported as spam, so it can't be subscribed again. Please get in touch if that's a mistake.");
      }
      deps.logger.error({ err: err instanceof Error ? err.message : String(err) }, `newsletter: ${what} failed`);
      throw new HttpError(503, "internal", "The newsletter service isn't responding. Please try again in a few minutes.");
    }
  }

  return {
    async get(reader: Reader): Promise<Subscription> {
      if (unavailable) return { status: "unavailable" };
      return { status: await ask("reading a subscription", () => provider.subscriptionStatus(reader.email)) };
    },

    async set(reader: Reader, subscribed: boolean): Promise<Subscription> {
      if (unavailable) throw new HttpError(503, "internal", "The newsletter isn't available right now.");
      if (subscribed) {
        await ask("subscribing", () => provider.subscribe(reader.email, reader.name ?? undefined));
        return { status: "subscribed" };
      }
      await ask("unsubscribing", () => provider.unsubscribe(reader.email));
      return { status: "not_subscribed" };
    },

    /** Right to erasure (account deletion). Throws when listmonk does not answer, so nobody is told their data is gone when it is not. */
    async erase(reader: Reader): Promise<void> {
      if (unavailable) return;
      await ask("erasing a subscriber", () => provider.eraseSubscriber(reader.email));
    },

    /** Head count for the admin screens; `null` when it cannot be read. Never throws. */
    async count(): Promise<number | null> {
      if (unavailable) return null;
      return provider.subscriberCount().catch((err: unknown) => {
        deps.logger.warn({ err: err instanceof Error ? err.message : String(err) }, "newsletter: subscriber count unavailable");
        return null;
      });
    },

    async audience(): Promise<Audience> {
      const [subscribers, manageUrl] = await Promise.all([this.count(), provider.manageUrl().catch(() => null)]);
      return { configured: !unavailable, subscribers, manageUrl };
    },
  };
}

export type SubscriptionsService = ReturnType<typeof createSubscriptionsService>;
