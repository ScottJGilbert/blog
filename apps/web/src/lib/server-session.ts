import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api } from "./api";
import { AUTH_HINT_COOKIE } from "./auth-hint";

/**
 * For pages that only make sense signed out (sign in, sign up): send a visitor who already has a session on to `next`.
 * Without the hint cookie the header would still offer "Sign in" there, so those go through /auth/complete, which sets it.
 */
export async function redirectIfSignedIn(next: string): Promise<void> {
  const jar = await cookies();
  // `blog.session_token`, with a `__Secure-` prefix on HTTPS
  if (!jar.getAll().some((c) => c.name.endsWith("blog.session_token"))) return;
  try {
    await api.me({ cache: "no-store", headers: { cookie: jar.toString() } });
  } catch {
    return; // expired, suspended, or the API is down: show the form
  }
  redirect(jar.get(AUTH_HINT_COOKIE)?.value === "1" ? next : `/auth/complete?next=${encodeURIComponent(next)}`);
}
