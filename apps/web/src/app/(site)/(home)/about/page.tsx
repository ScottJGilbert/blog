import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/PageContainer";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { PhotoStack } from "./PhotoStack";
import Image from "next/image";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Scott Gilbert, a computer engineer who writes about engineering, making and meaningful human impact.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    // Swiped photos fly past the screen edge: clip them instead of growing a scrollbar.
    <div className="overflow-x-clip">
    <PageContainer className="py-12 sm:py-16">
      {/* Fills the first screen: viewport minus header, container top padding and the next section's top margin. */}
      <div className="grid min-h-[calc(100svh-var(--spacing-header)-7rem)] content-start gap-12 sm:min-h-[calc(100svh-var(--spacing-header)-8rem)] lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <div>
          <SectionHeader title="About the author" />
          <div className="mt-8 max-w-reading space-y-5 text-lg leading-8 text-muted">
            <p>
              Hello! I&apos;m Scott Gilbert, an undergraduate computer engineering student at the University of Illinois Urbana-Champaign.
            </p>
            <p>
              I originally started this blog to practice my skills in full-stack development and systems engineering, but it&apos;s since grown into much more: a home for sharing my thoughts and some of the cool stuff I work on with the world. Thanks for stopping by, and I hope you enjoy!
            </p>
            <p>Oh, and if you&apos;ve ever been to my portfolio... yes, I like the color green.</p>
            <p>
              Want to get in touch? Email me at{" "}
              <a href="mailto:hello@scottgilbert.dev" className="font-semibold text-accent underline underline-offset-4">
                hello@scottgilbert.dev
              </a>
              .
            </p>
          </div>
        </div>
        <div>
          <Image src="/about/portrait.jpg" alt="Scott Gilbert" width={600} height={750} sizes="20rem" preload fetchPriority="high" draggable={false} className="mx-auto aspect-[4/5] w-full max-w-xs rounded-card object-cover lg:max-w-none" />
        </div>
      </div>

      <section className="mt-16 grid gap-12 border-t border-border pt-16 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <div>
          <SectionHeader
            as="h2"
            eyebrow="Beyond the blog"
            title="What I do"
            description="A few of the things that keep me busy when I'm not writing."
          />
        </div>
        <PhotoStack />
      </section>
    </PageContainer>
    </div>
  );
}
