"use client";

import { useEffect } from "react";

/** X embeds report their rendered height via postMessage; apply it so the frame has no blank area or inner scrollbar. */
export function TweetResizer() {
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== "https://platform.twitter.com") return;
      const message = event.data?.["twttr.embed"];
      const height = message?.method === "twttr.private.resize" ? Number(message.params?.[0]?.height) : 0;
      if (!(height > 0)) return;
      for (const frame of document.querySelectorAll<HTMLIFrameElement>(".bcf-embed--tweet > iframe")) {
        if (frame.contentWindow === event.source) frame.style.height = `${height}px`;
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return null;
}
