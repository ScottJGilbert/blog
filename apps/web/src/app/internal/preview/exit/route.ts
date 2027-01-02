import { UuidSchema } from "@blog/shared";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

/** GET /internal/preview/exit?id=: turns Draft Mode off and returns to the post's editor. */
export async function GET(request: NextRequest) {
  (await draftMode()).disable();
  const id = UuidSchema.safeParse(request.nextUrl.searchParams.get("id"));
  redirect(id.success ? `/admin/posts/${id.data}` : "/admin/posts");
}
