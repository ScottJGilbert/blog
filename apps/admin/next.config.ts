import path from "node:path";
import type { NextConfig } from "next";

/**
 * Admin app. Lives under `/admin` (see docs/SPEC.md §1/§3): in production the platform routes `/admin` to this
 * service; locally it also works standalone (e.g. http://localhost:3001/admin).
 * `/api/*` is proxied to the API service so the browser (cookies, CSRF Origin check) always talks to ONE origin.
 *
 * NOTE: `rewrites()` is evaluated at build time. Set API_INTERNAL_URL when running `next build`.
 */
const API_INTERNAL_URL = (process.env.API_INTERNAL_URL ?? "http://localhost:4000").replace(/\/+$/, "");

const isProd = process.env.NODE_ENV === "production";
/** Vercel preview deployments inject the Vercel toolbar / comments (vercel.live); production never loads it. */
const isPreview = process.env.VERCEL_ENV === "preview";
/**
 * On Vercel the top-level `rewrites` of vercel.json send `/api/*` straight to the API service, so this app never sees it;
 * a baked-in rewrite target (build-time env!) would only be a second, possibly stale route. Locally / in containers it is the
 * single-origin proxy; ADMIN_API_PROXY=1 forces it anywhere.
 */
const proxyApi = !process.env.VERCEL || process.env.ADMIN_API_PROXY === "1";

/**
 * Content-Security-Policy. Statically rendered pages cannot carry per-request nonces, so the inline scripts Next and the
 * theme bootstrap emit need 'unsafe-inline'; everything else is locked down. Images may come from any https host (cover
 * images, embedded media) and from blob:/data: (upload previews). Frames: none, except the video/design embeds the
 * Lexical editor can render inside a post (same allow-list as the public site). The newsletter preview is a sandboxed
 * `srcdoc` iframe, which inherits this policy.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isPreview ? " https://vercel.live" : ""}${isProd ? "" : " 'unsafe-eval'"}`,
  `style-src 'self' 'unsafe-inline'${isPreview ? " https://vercel.live" : ""}`,
  "img-src 'self' data: blob: https:",
  `font-src 'self' data:${isPreview ? " https://vercel.live https://assets.vercel.com" : ""}`,
  `connect-src 'self'${isPreview ? " https://vercel.live https://vercel.com wss://ws-us3.pusher.com" : ""}${isProd ? "" : " ws: wss:"}`,
  `frame-src https://www.youtube-nocookie.com https://www.youtube.com https://www.figma.com https://platform.twitter.com${isPreview ? " https://vercel.live" : ""}`,
  "media-src 'self' blob: https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  basePath: "/admin",
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ["@blog/shared", "@blog/content"],
  // Webpack (not Turbopack) because Turbopack cannot run loaders over CSS; see build-tools/strip-remote-css-imports.cjs.
  webpack(config) {
    config.module.rules.unshift({
      // (no `test: /\.css$/`: Next disables its built-in CSS support when it sees a custom CSS rule)
      include: /lexical-blog-editor[\\/]build[\\/].*\.css$/,
      enforce: "pre",
      use: [{ loader: path.join(process.cwd(), "build-tools/strip-remote-css-imports.cjs") }],
    });
    config.module.rules.push(
      {
        // The package loads the views of images, equations and dates on first insert. Bundle them with the editor instead: a
        // failed download at that moment (a tab left open across a deployment, a network blip) took the whole editor down.
        include: /lexical-blog-editor[\\/]build[\\/]nodes[\\/].*\.js$/,
        parser: { dynamicImportMode: "eager" },
      },
      {
        // The package expects image imports to be URLs (Next's own loader yields objects, see `disableStaticImages`).
        test: /\.(png|jpe?g|gif|webp|avif|svg)$/i,
        include: /lexical-blog-editor[\\/]build[\\/]/,
        issuer: { not: /\.css$/ },
        type: "asset/resource",
        generator: { filename: "static/media/[name].[hash:8][ext]" },
      },
    );
    return config;
  },
  // Image files imported from JS are plain URLs, not `next/image` objects; only the editor package imports any.
  images: { disableStaticImages: true },
  async rewrites() {
    if (!proxyApi) return [];
    return [
      // `basePath: false` => matches `/api/...` (not `/admin/api/...`); the API owns the whole `/api` prefix.
      { source: "/api/:path*", destination: `${API_INTERNAL_URL}/api/:path*`, basePath: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Authenticated HTML must never be cached by a shared cache / bfcache-restored after sign-out.
        source: "/((?!_next/static|_next/image).*)",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};

export default nextConfig;
