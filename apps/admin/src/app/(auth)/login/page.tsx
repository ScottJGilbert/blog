import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/server-session";
import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./login-form";
import { NotAuthorised } from "./not-authorised";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

/** `?error=<code>` values Better Auth appends when a social sign-in is refused. */
const SOCIAL_ERRORS = new Map([
  ["email_not_verified", "Verify your email address first. We've sent you a verification link."],
  ["account_not_linked", "An account with this email already exists, but the email isn't verified. Sign in with your password."],
  ["email_not_found", "That account didn't share an email address, so it can't be used to sign in."],
  ["USER_BANNED", "This account has been suspended."],
]);

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; reason?: string; expired?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const session = await getSession();

  if (session.status === "ok") {
    if (session.me.role === "admin") redirect(next);
    return <NotAuthorised name={session.me.name} email={session.me.email} />;
  }

  const notice =
    session.status === "suspended"
      ? session.message || "This account has been suspended."
      : sp.expired
        ? "Your session has expired. Please sign in again."
        : sp.reason === "suspended"
          ? "This account has been suspended."
          : sp.error
            ? (SOCIAL_ERRORS.get(sp.error) ?? "Sign-in didn't complete. Please try again or use your password.")
            : null;

  return <LoginForm next={next} notice={notice} />;
}
