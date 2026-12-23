import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard, linkClass } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";
import { SignedInRedirect } from "@/components/auth/SignedInRedirect";
import { safeNext } from "@/lib/safe-redirect";
import { redirectIfSignedIn } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to comment and manage your newsletter subscription.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: true },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  await redirectIfSignedIn(next);
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const email = typeof sp.email === "string" ? sp.email.slice(0, 254) : undefined;
  const nextQuery = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return (
    <AuthCard
      title="Sign in"
      description="Welcome back. Sign in to join the conversation."
      footer={
        <p>
          New here?{" "}
          <Link prefetch={false} href={`/signup${nextQuery}`} className={linkClass}>
            Create an account
          </Link>
        </p>
      }
    >
      <SignedInRedirect next={next} />
      <LoginForm next={next} initialError={error} initialEmail={email} />
    </AuthCard>
  );
}
