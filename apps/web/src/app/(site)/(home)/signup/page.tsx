import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard, linkClass } from "@/components/auth/AuthCard";
import { SignupForm } from "@/components/auth/SignupForm";
import { SignedInRedirect } from "@/components/auth/SignedInRedirect";
import { safeNext } from "@/lib/safe-redirect";
import { redirectIfSignedIn } from "@/lib/server-session";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create an account to comment on posts and subscribe to the newsletter.",
  alternates: { canonical: "/signup" },
  robots: { index: false, follow: true },
};

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  await redirectIfSignedIn(next);
  const nextQuery = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return (
    <AuthCard
      title="Create an account"
      description="Comment on posts and get new ones by email. We'll send a link to verify your address."
      footer={
        <p>
          Already have an account?{" "}
          <Link prefetch={false} href={`/login${nextQuery}`} className={linkClass}>
            Sign in
          </Link>
        </p>
      }
    >
      <SignedInRedirect next={next} />
      <SignupForm next={next} />
    </AuthCard>
  );
}
