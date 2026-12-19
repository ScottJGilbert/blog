import type { Metadata } from "next";
import Link from "next/link";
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
    <PageContainer size="prose" className="py-12 sm:py-16">
      <SectionHeader
        eyebrow="About"
        title="About the author"
        description="This blog is maintained by Scott, a computer engineer passionate about technology and about making miracles happen at the same time."
      />
      <div>
        Hello! I&apos;m Scott Gilbert, an undergraduate computer engineering student at the University of Illinois Urbana-Champaign.

        I originally started this blog to practice my skills in full-stack devlopment and systems engineering, but it&apos;s since grown into a much home for sharing my thoughts and some of the cool stuff I work on with the world. Thanks for stopping by, and I hope you enjoy!

        Oh and, if you&apos;ve ever been to my portfolio... yes, I like the color green.
      </div>
      <Image src="/about/portrait.jpg" alt="Scott Gilbert" width={600} height={750} sizes="(min-width: 640px) 320px, 80vw" draggable={false} className="mt-6 aspect-[4/5] w-full rounded-card object-cover" />
      <PhotoStack />
      <div className="mt-10 space-y-5 text-lg leading-8 text-muted">
        <p>
          More information about the author and the mission of this blog is
          coming soon. In the meantime, browse the{" "}
          <Link
            prefetch={false}
            href="/personal"
            className="font-semibold text-accent underline underline-offset-4"
          >
            Personal Blog
          </Link>
          ,{" "}
          <Link
            prefetch={false}
            href="/engineering"
            className="font-semibold text-accent underline underline-offset-4"
          >
            Engineering Blog
          </Link>
          ,{" "}
          <Link
            prefetch={false}
            href="/cookbook"
            className="font-semibold text-accent underline underline-offset-4"
          >
            cookbook
          </Link>{" "}
          sections.
        </p>
      </div>
    </PageContainer>
  );
}
