import { hasStatus } from "./api-error";

export const SUBSCRIPTION_UNAVAILABLE = "The newsletter service isn’t answering right now. Please try again later.";
export const SUBSCRIPTION_BLOCKED =
  "Emails to your address bounced or were reported as spam, so it can’t be subscribed. Get in touch if you think that’s a mistake.";

export function subscriptionErrorMessage(err: unknown): string {
  if (hasStatus(err, 409)) return SUBSCRIPTION_BLOCKED;
  if (hasStatus(err, 403)) return "Verify your email address first.";
  if (hasStatus(err, 429)) return "Too many changes in a row. Wait a minute and try again.";
  if (hasStatus(err, 503)) return SUBSCRIPTION_UNAVAILABLE;
  return "Couldn’t update your subscription. Please try again.";
}
