import { renderHtml } from "@blog/content";
import { describe, expect, it } from "vitest";
import { prepareContentHtml } from "@/components/blog/post/prepare-html";
import { readConsent, writeConsent } from "@/lib/cookie-consent";

// Shape @blog/content's web renderer emits for embeds (render/html.ts `iframe()`).
const embed = (kind: string, src: string, style: string, align = "") =>
  `<div class="bcf-embed bcf-embed--${kind}"${align}><iframe src="${src}" title="t" width="560" height="315" loading="lazy" ` +
  `referrerpolicy="strict-origin-when-cross-origin" allowfullscreen sandbox="allow-scripts" style="${style}"></iframe></div>`;

describe("prepareContentHtml embed gating", () => {
  it("parks the iframe in an inert template behind a same-sized placeholder", () => {
    const out = prepareContentHtml(embed("youtube", "https://www.youtube-nocookie.com/embed/abc123XYZ", "width:100%;max-width:560px;aspect-ratio:16/9;height:auto;border:0", ' style="text-align:center"'));
    expect(out).toMatch(/^<div class="bcf-embed bcf-embed--youtube" style="text-align:center"><template><iframe [^]*<\/iframe><\/template><div class="ViewerTheme__embedBlocked"/);
    expect(out.replace(/<template>.*<\/template>/, "")).not.toContain("<iframe");
    expect(out).toContain('style="width:100%;max-width:560px;aspect-ratio:16/9;height:auto"');
    expect(out).toContain('href="https://www.youtube.com/watch?v=abc123XYZ"');
    expect(out).toContain("data-consent-accept");
    expect(out).toContain('href="/cookies" data-gate="rejected"');
  });

  it("links tweets and Figma files to their public pages", () => {
    expect(prepareContentHtml(embed("tweet", "https://platform.twitter.com/embed/Tweet.html?dnt=true&amp;id=12345", "height:500px;border:0"))).toContain('href="https://x.com/i/web/status/12345"');
    const figma = `https://www.figma.com/embed?embed_host=bcf&amp;url=${encodeURIComponent("https://www.figma.com/file/AbCdEf123")}`;
    expect(prepareContentHtml(embed("figma", figma, "border:0"))).toContain('href="https://www.figma.com/file/AbCdEf123"');
  });

  it("gates every embed the real @blog/content renderer emits", () => {
    const children = [
      { type: "youtube", version: 1, format: "center", videoID: "abc123XYZ" },
      { type: "tweet", version: 1, format: "", id: "12345" },
      { type: "figma", version: 1, format: "", documentID: "AbCdEf123" },
    ];
    const html = renderHtml({ root: { type: "root", version: 1, direction: null, format: "", indent: 0, children } } as never);
    const out = prepareContentHtml(html);
    expect(out.match(/ViewerTheme__embedBlocked/g)).toHaveLength(3);
    expect(out.replace(/<template>.*?<\/template>/g, "")).not.toContain("<iframe");
  });

  it("leaves content without embeds untouched", () => {
    expect(prepareContentHtml("<p>hi</p>")).toBe("<p>hi</p>");
  });
});

describe("cookie consent", () => {
  it("reads only the two valid values", () => {
    expect(readConsent("a=1; cookie-consent=accepted")).toBe("accepted");
    expect(readConsent("cookie-consent=rejected; b=2")).toBe("rejected");
    expect(readConsent("cookie-consent=yes")).toBeNull();
    expect(readConsent("x-cookie-consent=accepted")).toBeNull();
    expect(readConsent("")).toBeNull();
  });

  it("writes a 12-month Lax cookie and notifies listeners", () => {
    const target = new EventTarget();
    let notified = 0;
    target.addEventListener("cookie-consent-change", () => notified++);
    Object.assign(globalThis, { document: { cookie: "" }, location: { protocol: "https:" }, window: target });
    writeConsent("rejected");
    expect(document.cookie).toBe("cookie-consent=rejected; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
    expect(notified).toBe(1);
  });
});
