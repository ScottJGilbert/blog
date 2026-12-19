import "@scottjgilbert/lexical-blog-editor/styles/ViewerTheme.css";
import "@blog/content/styles.css";
import "katex/dist/katex.min.css";
import "./post-prose.css";
import { prepareContentHtml } from "./prepare-html";
import { EmbedGate } from "./EmbedGate";
import { TweetResizer } from "./TweetResizer";

/**
 * The post body: server-rendered HTML from the API (`contentHtml`), no client JavaScript except for embeds
 * (EmbedGate loads them after cookie consent; TweetResizer sizes X posts). The HTML is produced and
 * escaped by @blog/content (URL-scheme allowlist, iframe host allowlist, allowlisted inline styles).
 */
export function PostContent({ html }: { html: string }) {
  return (
    <>
      <div className="post-prose" dangerouslySetInnerHTML={{ __html: prepareContentHtml(html) }} />
      {html.includes("bcf-embed--") && <EmbedGate />}
      {html.includes("bcf-embed--tweet") && <TweetResizer />}
    </>
  );
}
