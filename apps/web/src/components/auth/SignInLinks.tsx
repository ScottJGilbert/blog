"use client";

import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth-store";
import { linkClass } from "./AuthCard";

/** "Back to sign in", or back to the account for someone who is signed in. */
export function BackToSignIn() {
  const signedIn = useAuth().status === "authenticated";
  return (
    <Link prefetch={false} href={signedIn ? "/account" : "/login"} className={linkClass}>
      {signedIn ? "Back to your account" : "Back to sign in"}
    </Link>
  );
}

/** A "Sign in" button that is only there when the visitor turns out to have no session. */
export function SignInButtonIfNeeded() {
  const auth = useAuth();
  if (auth.status !== "anonymous" || !auth.checked) return null;
  return (
    <ButtonLink href="/login" variant="secondary" size="lg">
      Sign in
    </ButtonLink>
  );
}
