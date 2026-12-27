"use client";

import { useEffect } from "react";
import { useConsent, writeConsent } from "@/lib/cookie-consent";

/**
 * Loads the post's third-party embeds once the reader accepts cookies. prepareContentHtml parks each iframe in a
 * <template> beside a placeholder; this sets the consent state the placeholder's CSS keys off and, on "accepted",
 * swaps each placeholder for its iframe.
 */
export function EmbedGate() {
  const consent = useConsent();

  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".post-prose");
    if (!root || consent === undefined) return;
    root.dataset.consent = consent ?? "undecided";
    if (consent !== "accepted") return;
    for (const template of root.querySelectorAll<HTMLTemplateElement>(".bcf-embed > template")) {
      template.nextElementSibling?.remove();
      template.replaceWith(template.content);
    }
  }, [consent]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest?.(".post-prose [data-consent-accept]")) writeConsent("accepted");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
