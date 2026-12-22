"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { refreshAuth, useAuth } from "@/lib/auth-store";

/**
 * Leaves the sign-in / sign-up page as soon as there is a session. The server already redirects signed-in visitors; this
 * covers pages that came out of a cache (back button) and signing in from another tab.
 */
export function SignedInRedirect({ next }: { next: string }) {
  const router = useRouter();
  const signedIn = useAuth().status === "authenticated";

  useEffect(() => {
    const recheck = () => {
      if (document.visibilityState === "visible") void refreshAuth();
    };
    window.addEventListener("pageshow", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener("pageshow", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, []);

  useEffect(() => {
    if (signedIn) router.replace(next);
  }, [signedIn, next, router]);
  return null;
}
