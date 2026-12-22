"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { SubscriptionStatus } from "@blog/shared";
import { useAuth } from "./auth-store";
import { getBrowserApi } from "./browser-api";

/**
 * Newsletter status of the signed-in account, shared by the footer, the home page and the account page: one lookup
 * however many of them are on screen. The API asks Listmonk each time, so nothing is fetched until `active` (the caller
 * is on screen) and never for visitors without a verified account.
 */
interface Snapshot {
  userId: string | null;
  /** `null` while the lookup is running. */
  status: SubscriptionStatus | null;
}

const EMPTY: Snapshot = { userId: null, status: null };
let state: Snapshot = EMPTY;
const listeners = new Set<() => void>();

function emit(next: Snapshot) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

async function load(userId: string): Promise<void> {
  emit({ userId, status: null });
  let status: SubscriptionStatus;
  try {
    status = (await (await getBrowserApi()).subscription.get({ cache: "no-store" })).status;
  } catch {
    status = "unavailable";
  }
  // A change made (or another account signed in) while this was running wins.
  if (state.userId === userId && state.status === null) emit({ userId, status });
}

export function useSubscription(active = true) {
  const auth = useAuth();
  const userId = auth.me?.emailVerified ? auth.me.id : null;
  const snapshot = useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY,
  );
  useEffect(() => {
    if (active && userId && state.userId !== userId) void load(userId);
  }, [active, userId]);

  return {
    status: snapshot.userId === userId ? snapshot.status : null,
    retry: () => {
      if (userId) void load(userId);
    },
    /** Rejects with the API error when the change was not made. */
    set: async (subscribed: boolean) => {
      if (!userId) return;
      const { status } = await (await getBrowserApi()).subscription.set(subscribed);
      emit({ userId, status });
    },
  };
}
