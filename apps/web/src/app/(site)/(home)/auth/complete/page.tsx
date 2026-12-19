import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthComplete } from "@/components/auth/AuthComplete";
import { safeNext } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Signing in", robots: { index: false, follow: false } };

export default async function AuthCompletePage({ searchParams }: PageProps<"/auth/complete">) {
  const sp = await searchParams;
  // An expired verification link from a social sign-up lands here: offer a new one.
  if (sp.error) redirect(`/verify-email?error=1&next=${encodeURIComponent(safeNext(sp.next))}`);
  return (
    <AuthCard title="Signing you in">
      <AuthComplete next={safeNext(sp.next)} />
    </AuthCard>
  );
}
