import type { Metadata } from "next";
import type { PostDetail } from "@blog/shared";
import { truncateAtWord } from "@blog/content";
import { getPost, getPreview } from "@/lib/api";
import { imageSource } from "@/lib/media-hosts";
import { postHref } from "@/lib/paths";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import { SITE_URL } from "@/lib/site-url";

/** Absolute URL for a (possibly site-relative) image path. */
export function absoluteUrl(pathOrUrl: string): string {
  return /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

export async function postMetadata(slug: string): Promise<Metadata> {
  const post = await getPost(slug);
  if (!post) return { title: (await getPreview(slug))?.title ?? "Post not found", robots: { index: false } };
  // A post addressed under the wrong section is redirected by the page; canonicalise either way.
  const path = postHref(post.section, post.slug);
  const description = truncateAtWord(post.excerpt || SITE_DESCRIPTION, 160);
  const cover = post.coverImageUrl ? imageSource(post.coverImageUrl).src : null;
  const images = cover ? [{ url: absoluteUrl(cover), alt: post.coverImageAlt ?? post.title }] : undefined;
  return {
    title: post.title,
    description,
    alternates: { canonical: path },
    authors: [{ name: post.author.name }],
    keywords: post.tags.map((t) => t.name),
    openGraph: {
      type: "article",
      url: path,
      title: post.title,
      description,
      siteName: SITE_NAME,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.author.name],
      section: post.section,
      tags: post.tags.map((t) => t.name),
      images,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title: post.title,
      description,
      images: images?.map((i) => i.url),
    },
  };
}

export function blogPostingJsonLd(post: PostDetail) {
  const url = `${SITE_URL}${postHref(post.section, post.slug)}`;
  const cover = post.coverImageUrl ? imageSource(post.coverImageUrl).src : null;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { "@type": "Person", name: post.author.name },
    publisher: { "@type": "Person", name: SITE_NAME, url: SITE_URL },
    articleSection: post.section,
    keywords: post.tags.map((t) => t.name).join(", ") || undefined,
    image: cover ? [absoluteUrl(cover)] : undefined,
    inLanguage: "en",
  };
}

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " ", "&amp;": "&" };
const textOf = (html: string) =>
  html.replace(/<[^>]+>/g, "").replace(/&(?:lt|gt|quot|#39|nbsp|amp);/g, (e) => ENTITIES[e]!).replace(/\s+/g, " ").trim();

/** Text of the list items under the heading called `heading`, up to the next heading. */
function listUnder(html: string, heading: RegExp): string[] {
  const part = html.split(/(?=<h[1-6][\s>])/).find((p) => heading.test(textOf(p.slice(0, p.search(/<\/h[1-6]>/)))));
  return [...(part ?? "").matchAll(/<li[\s>][\s\S]*?<\/li>/g)].map((m) => textOf(m[0])).filter(Boolean);
}

/**
 * schema.org Recipe, read from the cookbook's conventions: "Ingredients" and "Method" lists in the body, and an excerpt
 * like "Serves 4 · 15 min prep · 35 min cook". Falls back to BlogPosting when a post doesn't have both lists.
 */
export function recipeJsonLd(post: PostDetail) {
  const article = blogPostingJsonLd(post);
  const recipeIngredient = listUnder(post.contentHtml, /^ingredients$/i);
  const steps = listUnder(post.contentHtml, /^(method|instructions|directions|steps)$/i);
  if (recipeIngredient.length === 0 || steps.length === 0) return article;
  const minutes = (kind: string) => {
    const m = new RegExp(`(\\d+) min (?:${kind})\\b`, "i").exec(post.excerpt);
    return m ? `PT${m[1]}M` : undefined;
  };
  const { headline, ...shared } = article;
  return {
    ...shared,
    "@type": "Recipe",
    name: headline,
    articleSection: undefined, // not a Recipe property
    recipeYield: /\b(?:serves|makes) (\d+)/i.exec(post.excerpt)?.[1],
    prepTime: minutes("prep"),
    cookTime: minutes("cook|bake"),
    recipeIngredient,
    recipeInstructions: steps.map((text) => ({ "@type": "HowToStep", text })),
  };
}

/** JSON for an inline <script type="application/ld+json">: `<` is escaped so content can never close the tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
