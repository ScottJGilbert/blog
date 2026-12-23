"use client";

import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { SmartLink } from "@/components/ui/SmartLink";
import { PageContainer } from "@/components/layout/PageContainer";
import { useConsent, writeConsent } from "@/lib/cookie-consent";

/** Non-modal consent bar, shown until the reader chooses (client-only, so readers without JavaScript never get dead buttons). */
export function CookieBanner() {
  const consent = useConsent();
  const pathname = usePathname();
  if (consent !== null || pathname === "/cookies") return null;
  return (
    <section aria-label="Cookie consent" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface shadow-card print:hidden">
      <PageContainer className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Some posts embed content from YouTube, X or Figma, which set their own cookies. We only load it if you accept.{" "}
          <SmartLink href="/cookies" className="font-semibold text-accent underline underline-offset-4">
            Cookie settings
          </SmartLink>
        </p>
        <div className="flex shrink-0 gap-3">
          <Button onClick={() => writeConsent("accepted")}>Accept</Button>
          <Button onClick={() => writeConsent("rejected")}>Reject</Button>
        </div>
      </PageContainer>
    </section>
  );
}
