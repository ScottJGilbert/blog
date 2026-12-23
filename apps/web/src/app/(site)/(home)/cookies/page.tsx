import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/layout/PageContainer";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { ConsentControls } from "./ConsentControls";

export const metadata: Metadata = {
  title: "Cookies",
  description: "The cookies this blog uses, and your choice about third-party embeds.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPage() {
  return (
    <PageContainer className="py-12 sm:py-16">
      <SectionHeader title="Cookies" />
      <div className="mt-10 space-y-5 text-lg leading-8 text-muted">
        <p>
          Choose which cookies this site may use. You can change your mind at any time.
        </p>
        <ConsentControls />
        <noscript>
          <p>Changing this setting requires JavaScript. Without it, embeds stay blocked, but each one links to its original page.</p>
        </noscript>
        <p>
          For more details, see Our <Link href="/legal">Terms of Service and Privacy Policy</Link>.
        </p>
      </div>
    </PageContainer>
  );
}
