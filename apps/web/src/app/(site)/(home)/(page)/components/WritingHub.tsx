import type { ReactNode } from "react";
import type { IconType } from "react-icons";
import Link from "next/link";
import { clsx } from "clsx";
import {
  LuArrowRight,
  LuChefHat,
  LuCpu,
  LuHeartHandshake,
  LuPenLine,
} from "react-icons/lu";
import { PageContainer } from "@/components/layout/PageContainer";
import { buttonStyles } from "@/components/ui/Button";
import type { SectionId } from "@/lib/site";

interface HubCardProps {
  /** Card is painted with this section's theme (a preview of the destination). */
  section: SectionId;
  title: string;
  description: string;
  watermark: IconType;
  className?: string;
  children?: ReactNode;
}

/**
 * Whole-card link pattern: the CTA anchor stretches over the card with ::after,
 * so there is exactly one link per card (no nested interactive content).
 * Don't make any ancestor of the CTA `relative` or the stretch breaks.
 */
function HubCard({
  section,
  title,
  description,
  watermark: Watermark,
  className,
  children,
}: HubCardProps) {
  return (
    <article
      data-section={section}
      className={clsx(
        "group section-motif card-lift relative flex min-h-80 flex-col justify-between overflow-hidden rounded-panel border border-border bg-surface p-6 text-fg shadow-card sm:p-8 lg:p-10",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
        className,
      )}
    >
      <Watermark
        aria-hidden
        className="pointer-events-none absolute -right-4 -bottom-6 -z-10 size-40 text-accent opacity-10 motion-safe:transition-opacity motion-safe:duration-500 group-hover:opacity-20 sm:size-48"
      />
      <div className="relative z-10">
        <h3 className="mb-3 text-2xl sm:text-3xl">{title}</h3>
        <p className="max-w-md text-muted">{description}</p>
      </div>
      {children && <div className="mt-8">{children}</div>}
    </article>
  );
}

const stretched =
  "after:absolute after:inset-0 after:content-[''] focus-visible:outline-none";

export default function WritingHub() {
  return (
    <PageContainer size="wide" className="pb-8">
      <h2 className="mb-6 text-3xl">All Blogs</h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-12">
        <HubCard
          section="personal"
          title="Personal Blog"
          description="A hodgepodge of the stuff going on in my life, personal reflections, and a variety of other topics."
          watermark={LuPenLine}
          className="lg:col-span-8"
        >
          <Link
            prefetch={false}
            href="/personal"
            className={clsx(buttonStyles({ size: "lg" }), stretched)}
          >
            Read updates
            <LuArrowRight aria-hidden className="size-4" />
          </Link>
        </HubCard>

        <HubCard
          section="engineering"
          title="Engineering Blog"
          description="Experiences from the field, tech dives, and maybe showcasing some of the things I’m working on now!"
          watermark={LuCpu}
          className="lg:col-span-4"
        >
          <Link
            prefetch={false}
            href="/engineering"
            className={clsx(buttonStyles({ size: "lg" }), stretched)}
          >
            View work
            <LuArrowRight aria-hidden className="size-4" />
          </Link>
        </HubCard>

        <HubCard
          section="cookbook"
          title="The Cookbook"
          description="I’ve sort of gotten into cooking... want to see what I made?"
          watermark={LuChefHat}
          className="lg:col-span-5"
        >
          <Link
            prefetch={false}
            href="/cookbook"
            className={clsx(buttonStyles({ size: "lg" }), stretched)}
          >
            Open the cookbook
            <LuArrowRight aria-hidden className="size-4" />
          </Link>
        </HubCard>

        <HubCard
          section="home"
          title="Miracle Makers Blog (External)"
          description="Coming soon."
          watermark={LuHeartHandshake}
          className="lg:col-span-7"
        />
        {/* Link the card above to https://miracles.scottgilbert.dev once that blog is live. */}
      </div>
    </PageContainer>
  );
}
