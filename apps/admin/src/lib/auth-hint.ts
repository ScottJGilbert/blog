/**
 * The public site only looks a session up when this readable marker cookie is present (apps/web/src/lib/auth-store.ts),
 * so signing in here has to set it as well; otherwise the site's header would keep offering "Sign in".
 */
export function markSignedInOnSite() {
  document.cookie = `blog-auth=1; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}
