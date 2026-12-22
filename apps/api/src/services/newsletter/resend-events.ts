import { createHmac } from "node:crypto";
import { safeEqual } from "../../lib/crypto";
import type { BounceReport } from "./provider";

/** Deliveries older (or newer) than this are rejected, so a captured request cannot be replayed later. */
const TOLERANCE_SECONDS = 5 * 60;

/**
 * Verify a Resend webhook signature (Resend uses svix): HMAC-SHA256 over `id.timestamp.rawBody`, keyed with the base64 part
 * of the `whsec_…` secret. The header holds one or more space separated `v1,<base64>` signatures (several during rotation).
 */
export function verifyResendSignature(
  input: { id: unknown; timestamp: unknown; signature: unknown; rawBody: Buffer | undefined },
  secret: string,
  now: Date,
): boolean {
  const { id, timestamp, signature, rawBody } = input;
  if (typeof id !== "string" || typeof timestamp !== "string" || typeof signature !== "string" || !rawBody) return false;
  if (!/^\d+$/.test(timestamp) || Math.abs(now.getTime() / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  if (key.length === 0) return false;
  const expected = `v1,${createHmac("sha256", key).update(`${id}.${timestamp}.`).update(rawBody).digest("base64")}`;
  return signature.split(" ").some((s) => safeEqual(s, expected));
}

/**
 * Translate a Resend event into bounce reports for listmonk; `[]` for events that say nothing about the address.
 * `email.bounced`: `bounce.type` is Permanent, Transient or Undetermined. `email.suppressed`: Resend refused to send because the
 * address bounced or complained before, which is as final as a hard bounce.
 */
export function bouncesFromResendEvent(event: unknown): BounceReport[] {
  const e = event as { type?: unknown; created_at?: unknown; data?: { to?: unknown; bounce?: { type?: unknown; subType?: unknown } } } | null;
  const type =
    e?.type === "email.complained"
      ? "complaint"
      : e?.type === "email.suppressed"
        ? "hard"
        : e?.type === "email.bounced"
          ? String(e.data?.bounce?.type).toLowerCase() === "permanent"
            ? "hard"
            : "soft"
          : null;
  if (!type) return [];
  const to = Array.isArray(e?.data?.to) ? e.data.to : [e?.data?.to];
  const at = typeof e?.created_at === "string" ? new Date(e.created_at) : new Date(NaN);
  return to
    .filter((v): v is string => typeof v === "string" && v.includes("@"))
    .map((email) => ({ email: email.toLowerCase(), type, at: Number.isNaN(at.getTime()) ? new Date() : at }));
}
