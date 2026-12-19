"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { LuLogOut, LuMenu, LuSearch, LuX } from "react-icons/lu";
import { AccountLink } from "@/components/auth/AccountLink";
import { SignOutDialog } from "@/components/auth/SignOutDialog";
import { PageContainer } from "@/components/layout/PageContainer";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useAuth } from "@/lib/auth-store";
import { SECTIONS, SITE_DOMAIN, isActivePath } from "@/lib/site";

const NAV_LIST_ID = "primary-nav-list";

/**
 * Sticky site header (reserves its own 4rem of space, never overlaps content).
 *  - >= lg: brand, inline links, theme toggle.
 *  - <  lg: brand, theme toggle and a disclosure button that reveals the links
 *    in a panel below the header. Escape / outside click / focus leaving /
 *    route change all close it; Escape returns focus to the button.
 * It inherits colours and fonts from the surrounding [data-section] theme.
 */
export default function Navbar() {
  const pathname = usePathname();
  // Remember the path the menu was opened on: navigating elsewhere closes it
  // without needing an effect.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;

  const signedIn = useAuth().status === "authenticated";
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      {/* Outside <header>: its backdrop-filter would trap a fixed child. Also locks page scroll (globals.css). */}
      {open && (
        <div
          aria-hidden
          data-nav-backdrop
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          // Close on click, not on the blur that mousedown causes: otherwise the click lands on the page underneath.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setOpenPath(null)}
        />
      )}
      <header
        ref={headerRef}
        className="sticky top-0 z-40 print:hidden border-b border-border bg-bg/95 backdrop-blur-sm supports-[backdrop-filter]:bg-bg/85"
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpenPath(null);
            buttonRef.current?.focus();
          }
        }}
        onBlur={(event) => {
          // Keyboard users tabbing out of the open panel close it.
          if (open && !headerRef.current?.contains(event.relatedTarget)) {
            setOpenPath(null);
          }
        }}
      >
        <PageContainer
          size="wide"
          className="flex h-(--spacing-header) items-center justify-between gap-2"
        >
          <Link
            prefetch={false}
            href="/"
            aria-label={`${SITE_DOMAIN}, home`}
            className="inline-flex min-h-11 min-w-0 items-center truncate font-display text-[0.9375rem] font-extrabold tracking-tight text-accent sm:text-xl"
          >
            {SITE_DOMAIN}
          </Link>

          <div className="flex items-center gap-1">
            <nav aria-label="Primary">
              <ul
                id={NAV_LIST_ID}
                className={clsx(
                  "absolute inset-x-0 top-full max-h-[calc(100dvh-var(--spacing-header))] flex-col gap-1 overflow-y-auto border-b border-border bg-bg p-3 shadow-card",
                  "lg:static lg:flex lg:max-h-none lg:flex-row lg:gap-0 lg:overflow-visible xl:gap-1 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none",
                  open ? "flex" : "hidden",
                )}
              >
                {SECTIONS.map((link) => (
                  <li key={link.id}>
                    <Link
                      prefetch={false}
                      href={link.href}
                      aria-current={
                        isActivePath(pathname, link.href) ? "page" : undefined
                      }
                      className="flex min-h-11 items-center rounded-full px-4 text-base font-semibold text-fg transition-colors hover:bg-surface-2 aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-soft-fg aria-[current=page]:ring-2 aria-[current=page]:ring-accent aria-[current=page]:ring-inset lg:px-2 lg:text-sm lg:whitespace-nowrap xl:px-4"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                {/* Account lives in the menu panel below lg; lg+ shows it as the header pill next to the toggle. */}
                <li className="lg:hidden">
                  <Link
                    prefetch={false}
                    href="/search"
                    aria-current={pathname === "/search" ? "page" : undefined}
                    className="flex min-h-11 items-center gap-2 rounded-full px-4 text-base font-semibold text-fg transition-colors hover:bg-surface-2 aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-soft-fg aria-[current=page]:ring-2 aria-[current=page]:ring-accent aria-[current=page]:ring-inset"
                  >
                    <LuSearch aria-hidden className="size-5" />
                    Search
                  </Link>
                </li>
                <li className="lg:hidden">
                  <AccountLink variant="menu" />
                </li>
                {signedIn && (
                  <li className="lg:hidden">
                    <button
                      type="button"
                      onClick={() => {
                        // Focus the menu button first: the dialog hands focus back to it when it closes.
                        buttonRef.current?.focus();
                        setOpenPath(null);
                        setConfirmSignOut(true);
                      }}
                      className="flex min-h-11 w-full items-center gap-2 rounded-full px-4 text-base font-semibold text-fg transition-colors hover:bg-surface-2"
                    >
                      <LuLogOut aria-hidden className="size-5" />
                      Sign out
                    </button>
                  </li>
                )}
              </ul>
            </nav>

            <Link
              prefetch={false}
              href="/search"
              aria-label="Search"
              aria-current={pathname === "/search" ? "page" : undefined}
              className="hidden size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-surface-2 aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-soft-fg aria-[current=page]:ring-2 aria-[current=page]:ring-accent aria-[current=page]:ring-inset lg:inline-flex"
            >
              <LuSearch aria-hidden className="size-5" />
            </Link>
            <AccountLink variant="header" />
            {/* The slot is always there, so the session lookup can't shift the header. */}
            <span className="hidden size-11 shrink-0 lg:block">
              {signedIn && (
                <button
                  type="button"
                  aria-label="Sign out"
                  title="Sign out"
                  onClick={() => setConfirmSignOut(true)}
                  className="inline-flex size-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-surface-2"
                >
                  <LuLogOut aria-hidden className="size-5" />
                </button>
              )}
            </span>
            <ThemeToggle />

            <button
              ref={buttonRef}
              type="button"
              aria-expanded={open}
              aria-controls={NAV_LIST_ID}
              aria-label="Menu"
              onClick={() => setOpenPath(open ? null : pathname)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg transition-colors hover:bg-surface-2 lg:hidden"
            >
              {open ? (
                <LuX aria-hidden className="size-6" />
              ) : (
                <LuMenu aria-hidden className="size-6" />
              )}
            </button>
          </div>
        </PageContainer>
      </header>
      <SignOutDialog
        open={confirmSignOut}
        onClose={() => setConfirmSignOut(false)}
      />
    </>
  );
}
