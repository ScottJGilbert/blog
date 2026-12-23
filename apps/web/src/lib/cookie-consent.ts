"use client";

import { useSyncExternalStore } from "react";

/** Reader's choice about non-essential (third-party embed) cookies; `null` until they choose. */
export type Consent = "accepted" | "rejected" | null;

export const CONSENT_COOKIE = "cookie-consent";
const CHANGE_EVENT = "cookie-consent-change";
const MAX_AGE = 60 * 60 * 24 * 365;

export function readConsent(cookie: string): Consent {
  const value = cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`))?.slice(CONSENT_COOKIE.length + 1);
  return value === "accepted" || value === "rejected" ? value : null;
}

export function writeConsent(value: "accepted" | "rejected") {
  document.cookie = `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/** The reader's consent; `undefined` during SSR and hydration (unknown), so nothing consent-dependent renders on the server. */
export function useConsent(): Consent | undefined {
  return useSyncExternalStore(subscribe, () => readConsent(document.cookie), () => undefined);
}
