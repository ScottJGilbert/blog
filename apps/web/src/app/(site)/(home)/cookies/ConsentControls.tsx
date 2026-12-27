"use client";

import { clsx } from "clsx";
import { useConsent, writeConsent } from "@/lib/cookie-consent";

export function ConsentControls() {
  const consent = useConsent();
  return (
    <div className="divide-y divide-border rounded-card border border-border bg-surface">
      <CookieToggle
        id="essential"
        title="Essential cookies"
        description="Keep you signed in, remember your cookie choices, and other core functionality."
        checked
        locked
      />
      <CookieToggle
        id="third-party"
        title="Third-party cookies"
        description="Let posts show embedded content from third parties like YouTube, X and Figma. Those sites may set their own cookies and track you. While off, each embed is replaced by a link."
        checked={consent === "accepted"}
        // Unknown until hydration: keep it inert rather than show a state that may be wrong.
        locked={consent === undefined}
        onChange={(on) => writeConsent(on ? "accepted" : "rejected")}
      />
    </div>
  );
}

function CookieToggle({
  id,
  title,
  description,
  checked,
  locked = false,
  onChange,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  locked?: boolean;
  onChange?: (on: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-6 p-5 sm:p-6">
      <div>
        <h3 id={`${id}-label`} className="text-xl text-fg">
          {title}
        </h3>
        <p id={`${id}-desc`} className="mt-1 text-base leading-7 text-muted">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-desc`}
        aria-disabled={locked}
        onClick={() => !locked && onChange?.(!checked)}
        // 44px touch target around the 28px track (matches the site's button sizing).
        className={clsx("inline-flex h-11 w-14 shrink-0 items-center justify-center", locked ? "cursor-not-allowed opacity-60" : "cursor-pointer")}
      >
        <span
          aria-hidden
          className={clsx(
            "inline-flex h-7 w-12 items-center rounded-full transition-colors",
            checked ? "bg-accent" : "bg-surface-2 ring-1 ring-inset ring-border-strong",
          )}
        >
          <span className={clsx("size-5 rounded-full bg-bg shadow transition-transform", checked ? "translate-x-6" : "translate-x-1")} />
        </span>
      </button>
    </div>
  );
}
