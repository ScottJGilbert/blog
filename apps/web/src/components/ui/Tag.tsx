import { clsx } from "clsx";
import type { ReactNode } from "react";
import { SmartLink } from "./SmartLink";

const styles =
  "inline-flex min-h-6 items-center rounded-full bg-accent-soft px-3 py-0.5 text-[0.8125rem] font-semibold leading-5 text-accent-soft-fg";

/** Small pill used for tags and status chips. Pass `href` to make it a link. */
export function Tag({
  children,
  href,
  className,
}: {
  children: ReactNode;
  href?: string;
  className?: string;
}) {
  if (href) {
    return (
      <SmartLink
        href={href}
        className="group/tag inline-flex items-center rounded-full pointer-coarse:min-h-11 pointer-coarse:min-w-11"
      >
        <span
          className={clsx(
            styles,
            "transition-colors group-hover/tag:bg-accent group-hover/tag:text-accent-fg",
            className,
          )}
        >
          {children}
        </span>
      </SmartLink>
    );
  }
  return <span className={clsx(styles, className)}>{children}</span>;
}
