import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/PageContainer";
import { SectionHeader } from "@/components/layout/SectionHeader";
import { PhotoStack } from "./PhotoStack";
import Image from "next/image";
import { LuChefHat, LuCpu, LuMusic, LuSun } from "react-icons/lu";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Scott Gilbert, a computer engineer who writes about engineering, making and meaningful human impact.",
  alternates: { canonical: "/about" },
};

const activities = [
  {
    icon: LuMusic,
    title: "Marching Band",
    text: "I play trombone in the Marching Illini, the official marching band of the University of Illinois.",
  },
  {
    icon: LuSun,
    title: "Solar Car",
    text: "I work on the Illini Solar Car, a student-built solar-powered vehicle that competes in the American Solar Challenge.",
  },
  {
    icon: LuCpu,
    title: "Engineering",
    text: "I study computer engineering at UIUC and (something I enjoy even more) work on various projects related to software development and systems design.",
  },
  {
    icon: LuChefHat,
    title: "Cooking",
    text: "To the relief of my parents, I've found new ways to avoid going hungry in college—and to have some fun while at it.",
  },
];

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
          <Image src="/about/small/portrait.webp" alt="Scott Gilbert" width={600} height={750} unoptimized preload fetchPriority="high" draggable={false} className="mx-auto aspect-[4/5] w-full max-w-xs rounded-card object-cover lg:max-w-none" />
        </div>
      </div>

      <section className="mt-16 grid gap-12 border-t border-border pt-16 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
        <div>
          <SectionHeader
            as="h2"
            eyebrow="Beyond the blog"
            title="What I do"
            description="What I do when I'm not writing (which is pretty often)."
          />
          <ul className="mt-8 divide-y divide-border">
            {activities.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4 py-5 first:pt-0 last:pb-0 sm:gap-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent-soft-fg">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div>
                  <h3 className="text-xl text-fg">{title}</h3>
                  <p className="mt-1 text-lg leading-8 text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <PhotoStack />
      </section>
    </PageContainer>
    </div>
  );
}
