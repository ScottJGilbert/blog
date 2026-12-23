import { SetSubscriptionInputSchema } from "@blog/shared";
import { Router, type Request } from "express";
import type { Deps } from "../../deps";
import { HttpError, unauthorized } from "../../errors";
import { ok } from "../../lib/pagination";
import { parseBody } from "../../lib/validate";
import { requireUser, requireVerifiedUser } from "../../middleware/auth";
import { ListmonkError } from "../../services/newsletter";
import { bouncesFromResendEvent, verifyResendSignature } from "../../services/newsletter/resend-events";
import type { SubscriptionsService } from "../../services/newsletter/subscriptions";
import { noStore } from "./cache";

/**
 * `/me/subscription` (signed-in readers; subscribing needs a verified address, which is why there is no confirmation e-mail)
 * and the Resend webhook. Unsubscribing from an e-mail happens on listmonk's own page and needs no account.
 */
export function newsletterRouter(deps: Deps, subscriptions: SubscriptionsService): Router {
  const router = Router();

  router.get("/me/subscription", requireUser, async (req, res) => {
    noStore(res);
    // An unverified address may belong to somebody else: never reveal whether it is subscribed.
    ok(res, req.user!.emailVerified ? await subscriptions.get(req.user!) : { status: "not_subscribed" });
  });

  router.put("/me/subscription", requireVerifiedUser, deps.limiters.subscribe, async (req, res) => {
    const { subscribed } = parseBody(SetSubscriptionInputSchema, req);
    noStore(res);
    ok(res, await subscriptions.set(req.user!, subscribed));
  });

  // Resend → listmonk: bounces and spam complaints are forwarded, nothing is stored here.
  router.post("/webhooks/resend", async (req: Request & { rawBody?: Buffer }, res) => {
    const secret = deps.config.resendWebhookSecret;
    const signed =
      secret &&
      verifyResendSignature(
        { id: req.headers["svix-id"], timestamp: req.headers["svix-timestamp"], signature: req.headers["svix-signature"], rawBody: req.rawBody },
        secret,
        deps.now(),
      );
    if (!signed) throw unauthorized("Invalid webhook signature");
    const reports = bouncesFromResendEvent(req.body);
    for (const report of reports) {
      try {
        await deps.newsletter.recordBounce(report);
      } catch (err) {
        deps.logger.error({ err: err instanceof Error ? err.message : String(err), type: report.type }, "newsletter: forwarding a bounce failed");
        // An error status makes Resend deliver the event again later; a report listmonk rejects as invalid would only fail forever.
        if (!(err instanceof ListmonkError && err.status === 400)) throw new HttpError(503, "internal", "The bounce could not be recorded");
      }
    }
    ok(res, { forwarded: reports.length });
  });

  return router;
}
