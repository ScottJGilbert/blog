"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { LuCircleCheck } from "react-icons/lu";
import { Button, buttonStyles } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth-store";
import { SUBSCRIPTION_BLOCKED, SUBSCRIPTION_UNAVAILABLE, subscriptionErrorMessage } from "@/lib/subscription-error";
import { useSubscription } from "@/lib/subscription-store";

const ACCOUNT_PANEL = "/account#newsletter-title";
const linkClass = "inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4";

/** True once the element has been (nearly) on screen. */
function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(([entry]) => entry?.isIntersecting && setSeen(true), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen] as const;
}

/**
 * Newsletter call to action for whoever is looking: visitors are sent to sign in, verified accounts get a one-click
 * subscribe button, and subscribers are told that they already are.
 */
export function NewsletterCard({
  title = "Subscribe to my newsletter!",
  description = "Be the first to hear about new posts.",
  className,
}: {
  title?: string;
  description?: string;
  className?: string;
}) {
  const uid = useId();
  const [ref, seen] = useSeen<HTMLElement>();
  const auth = useAuth();
  const subscription = useSubscription(seen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSubscribed, setJustSubscribed] = useState(false);
  const subscribed = subscription.status === "subscribed";

  async function subscribe() {
    setBusy(true);
    setError(null);
    try {
      await subscription.set(true);
      setJustSubscribed(true);
    } catch (err) {
      setError(subscriptionErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function action() {
    if (auth.status === "anonymous") {
      const next = encodeURIComponent(ACCOUNT_PANEL);
      return (
        <div className="flex flex-wrap gap-3">
          <Link prefetch={false} href={`/login?next=${next}`} className={buttonStyles()}>
            Sign in to subscribe
          </Link>
          <Link prefetch={false} href={`/signup?next=${next}`} className={buttonStyles({ variant: "secondary" })}>
            Create an account
          </Link>
        </div>
      );
    }
    if (auth.status === "authenticated" && !auth.me.emailVerified) {
      return (
        <p className="text-muted">
          Verify your email address to subscribe.{" "}
          <Link prefetch={false} href="/account" className={linkClass}>
            Go to your account
          </Link>
        </p>
      );
    }
    if (auth.status === "unknown" || subscription.status === null) {
      return (
        <div role="status" aria-label="Checking your subscription">
          <div aria-hidden className="h-11 w-36 rounded-control bg-surface-2 motion-safe:animate-pulse" />
        </div>
      );
    }
    if (subscription.status === "blocked") return <p className="text-muted">{SUBSCRIPTION_BLOCKED}</p>;
    if (subscription.status === "unavailable") {
      return (
        <>
          <p className="text-muted">{SUBSCRIPTION_UNAVAILABLE}</p>
          <Button variant="secondary" className="mt-3" onClick={subscription.retry}>
            Try again
          </Button>
        </>
      );
    }
    if (subscribed) {
      return (
        <Link prefetch={false} href={ACCOUNT_PANEL} className={linkClass}>
          Manage your subscription
        </Link>
      );
    }
    return (
      <Button onClick={subscribe} disabled={busy} aria-busy={busy}>
        {busy ? "Subscribing…" : "Subscribe"}
      </Button>
    );
  }

  return (
    <section
      ref={ref}
      aria-labelledby={`${uid}-title`}
      className={clsx("rounded-card border border-border bg-surface p-6 text-fg sm:p-8", className)}
    >
      <h2 id={`${uid}-title`} className="flex items-center gap-2 text-2xl">
        {subscribed && <LuCircleCheck aria-hidden className="size-6 shrink-0 text-accent" />}
        {subscribed ? "You’re subscribed" : title}
      </h2>
      <p className="mt-2 text-muted">
        {subscribed ? "New posts will land in your inbox." : description}
        {auth.status === "anonymous" && " You’ll need a free account to subscribe."}
      </p>
      <div className="mt-5 min-h-11">{action()}</div>
      <p role="status" aria-live="polite" className={clsx("text-sm", error ? "mt-3 font-semibold text-danger" : "sr-only")}>
        {error ?? (justSubscribed && subscribed ? "You’re subscribed. Thanks!" : "")}
      </p>
    </section>
  );
}
