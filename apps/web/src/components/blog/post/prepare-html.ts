/**
 * Small, safe post-processing of the API's `contentHtml` (produced by @blog/content, so every text node and attribute
 * is already escaped and `<` never appears raw inside text; regexes over tags are therefore sound):
 *  - the page owns the only <h1>: if the content has h1s, every heading level shifts down by one;
 *  - tables get a focusable scroll region so wide tables never cause horizontal page scroll (WCAG 1.4.10, 2.1.1);
 *  - third-party embeds are parked behind a cookie-consent placeholder (see gateEmbed).
 */
export function prepareContentHtml(html: string): string {
  let out = html;
  if (/<h1[\s>]/.test(out)) {
    out = out.replace(/<(\/?)h([1-6])(?=[\s>])/g, (_m, slash: string, level: string) => `<${slash}h${Math.min(6, Number(level) + 1)}`);
  }
  if (out.includes("<table")) {
    out = out
      .replace(/<table(?=[\s>])/g, '<div class="post-table-wrap" role="region" aria-label="Table" tabindex="0"><table')
      .replace(/<\/table>/g, "</table></div>");
  }
  if (out.includes("web-share")) {
    // Chrome logs "Unrecognized feature: 'web-share'" to the console for the Permissions-Policy token the renderer puts
    // on embeds; the feature is not needed for an embedded player, so drop it from `allow=`.
    out = out.replace(/(\sallow="[^"]*?);?\s*web-share\b/g, "$1");
  }
  if (out.includes("bcf-embed--")) out = out.replace(EMBED, gateEmbed);
  return out;
}

const PROVIDERS = { youtube: "YouTube", figma: "Figma", tweet: "X" } as const;
type EmbedKind = keyof typeof PROVIDERS;

/** The `<div class="bcf-embed …"><iframe src=… style=…></iframe></div>` that @blog/content emits for web embeds. */
const EMBED = /(<div class="bcf-embed bcf-embed--(youtube|figma|tweet)"[^>]*>)(<iframe src="([^"]*)"[^>]*?style="([^"]*)"><\/iframe>)<\/div>/g;

/**
 * Third-party embeds must not load before consent, and posts stay static, so every iframe is parked in an inert
 * <template> behind a same-sized placeholder. EmbedGate (client) swaps them in once the reader accepts.
 */
function gateEmbed(_m: string, open: string, kind: EmbedKind, iframe: string, src: string, style: string): string {
  const provider = PROVIDERS[kind];
  const href = sourceUrl(kind, src.replaceAll("&amp;", "&"));
  const link = href ? `<a href="${href}" target="_blank" rel="noopener noreferrer nofollow">View on ${provider}</a>` : "";
  return (
    `${open}<template>${iframe}</template>` +
    `<div class="ViewerTheme__embedBlocked" style="${style.replace(/;?border:0/, "")}">` +
    `<p>This content is hosted by ${provider}.` +
    `<span data-gate="undecided"> Accept non-essential cookies to view it.</span>` +
    `<span data-gate="rejected"> You&#39;ve declined third-party cookies.</span></p>` +
    `<button type="button" data-gate="undecided" data-consent-accept>Accept cookies and load</button>` +
    `<a href="/cookies" data-gate="rejected">Change cookie settings</a>${link}</div></div>`
  );
}

/** Public page for an embed, rebuilt from its (renderer-validated) iframe URL. */
function sourceUrl(kind: EmbedKind, src: string): string | null {
  try {
    const u = new URL(src);
    const id = kind === "youtube" ? u.pathname.split("/").pop() : kind === "tweet" ? u.searchParams.get("id") : u.searchParams.get("url");
    if (!id || !/^[\w:/.-]+$/.test(id)) return null;
    if (kind === "youtube") return `https://www.youtube.com/watch?v=${id}`;
    if (kind === "tweet") return `https://x.com/i/web/status/${id}`;
    return id.startsWith("https://www.figma.com/") ? id : null;
  } catch {
    return null;
  }
}
