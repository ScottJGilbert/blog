import { draftMode } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { fetchPreview } from "@/lib/api";
import { parseSection, postHref } from "@/lib/paths";

/**
 * GET /internal/preview?section=&slug=: the admin app's "Preview" link. Turns Draft Mode on for admins, then goes to the
 * post's own URL. Everyone else is sent there too and gets the page's normal 404, so the link reveals nothing.
 */
export async function GET(request: NextRequest) {
  const section = parseSection(request.nextUrl.searchParams.get("section") ?? undefined);
  const slug = request.nextUrl.searchParams.get("slug");
  if (!section || !slug) notFound();
  if (await fetchPreview(slug)) (await draftMode()).enable();
  redirect(postHref(section, slug));
}
