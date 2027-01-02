# Deployment

Everything except listmonk runs on Vercel as **one project with three services** on a single domain
(see [Vercel Services](https://vercel.com/docs/services), configured via `experimentalServices` in the root `vercel.json`):

| Service | Entrypoint | Route prefix | Notes |
| --- | --- | --- | --- |
| `web` | `apps/web` (Next.js 16) | `/` | public site; also serves `/feed.xml`, `/sitemap.xml`, `/internal/revalidate` |
| `admin` | `apps/admin` (Next.js 16, `basePath: /admin`) | `/admin` | admin role required |
| `api` | `apps/api/src/index.ts` (Express 5) | `/api` | Better Auth at `/api/auth/*`; also answers un-prefixed in case Vercel strips the prefix |

Vercel Services is an experimental feature: in the project settings set the **Framework Preset to "Services"**, and
verify against the current docs that the prefix handling (`basePath` for admin, prefix stripping for the API) behaves as
described. The API mounts its router at both `/api` and `/`, and admin sets `basePath` explicitly, to be robust to either.

## 1. Database (Neon Postgres)
Neon is used as managed Postgres + pgvector. Auth is Better Auth in the API, media is Vercel Blob, and every query goes through `pg`/Drizzle straight to Postgres.

**Use two separate Neon projects**, one for production and one for previews, each installed from the Vercel Marketplace and connected to **only** its own Vercel environment, in the same region as the functions.
The integration injects everything the code needs. It reads, in this order:

| What | Variable (first one set wins) | Which Neon string |
| --- | --- | --- |
| Runtime queries (API) | `DATABASE_URL`, else `POSTGRES_URL` | **Pooled** (host contains `-pooler`) |
| Migrations and the build-time seed | `DATABASE_URL_UNPOOLED`, else `POSTGRES_URL_NON_POOLING`, else the runtime URL | **Direct** (no `-pooler`) |

Store-prefixed variables (`<STORE>_POSTGRES_URL`) are ignored, so connect the store without a custom prefix.

* **Pooler (PgBouncer, transaction mode)**: no session state survives between statements. The code therefore uses no `SET`, `LISTEN`, session advisory locks or named prepared statements
  (a test records every statement a migration issues), skips the optional `application_name` startup parameter on pooler hosts, and strips Prisma/PgBouncer hints from the URL before they reach `pg`.
  Migrations through the pooler work but are not serialised by an advisory lock (taken only on direct URLs): avoid running two at once.
* **Connection limits**: each Vercel instance keeps at most **3** connections (`DATABASE_POOL_MAX` overrides) and closes idle ones after 5 s; the pooler multiplexes them onto the database.
* **TLS**: `sslmode=require` means strict verification against the system CAs, which Neon's certificates pass: nothing to configure. For another host with a private CA set `DATABASE_SSL_CA` (PEM or base64 PEM), plus
  `DATABASE_SSL=verify-ca` to skip the hostname check. `DATABASE_SSL=no-verify` turns verification off explicitly; `sslmode=disable` (local Postgres) turns TLS off.
* **pgvector**: migration `0000` runs `CREATE EXTENSION IF NOT EXISTS vector`; there is nothing to enable by hand.
* **Migration `0003_supabase_lockdown`** is history from an earlier host. It does nothing on Neon or plain Postgres; keep the file, because applied migrations must not be edited or removed.
* **Migrations**: `DATABASE_URL_UNPOOLED=… pnpm db:migrate` from your machine/CI, or at build time (below).
* **Build-time migrations** (for when nobody can reach Postgres from a shell): the `api` service build (`pnpm --filter @blog/api build`) first runs `packages/db/src/migrate-on-build.ts`.
  `MIGRATE_ON_BUILD=1` migrates in any environment, `MIGRATE_ON_BUILD=0` never; unset = only on `VERCEL_ENV=preview` when a database URL exists; local builds never migrate. It logs `[migrate-on-build] …` lines (host only, never the URL/password),
  uses a 15 s connect timeout and a 5 min overall limit, and **any failure fails the build** (with a hint for TLS / password errors).
  `SEED_ON_BUILD=1` then seeds demo tags and posts (existing posts are left alone) plus **your** accounts: `SEED_ADMIN_EMAIL` + `SEED_ADMIN_PASSWORD` (>= 16 characters, not a known default) and optionally a verified reader
  `SEED_READER_EMAIL` + `SEED_READER_PASSWORD` for end-to-end tests. Missing or weak values are refused with a loud log line and no account is created. On Vercel the public demo accounts (`admin@example.com` …) are **never** created.
  Existing accounts keep their password unless `SEED_RESET_PASSWORDS=1`. The seed is skipped in `VERCEL_ENV=production`. Remove `SEED_*` once the accounts exist.
* **`pnpm db:seed` only touches a local database** (localhost, or a Docker Compose service name). For any other host it stops before connecting. `SEED_ALLOW_REMOTE=1` overrides that; even then the public demo accounts are not created, only demo posts and the `SEED_*` accounts.

## 2. Environment variables

Configure variables in Vercel for the environments and services that consume them; do not assume every variable needs to be
copied to all three services. The checked-in examples document local defaults: [root](../.env.example), [web](../apps/web/.env.example),
[admin](../apps/admin/.env.example), and [API](../apps/api/.env.example). The complete variable inventory and defaults are in
[SPEC §3](SPEC.md#3-environment-variables).

For a working production deployment:

| Consumer | Set/configure | Notes |
| --- | --- | --- |
| API | A production Postgres URL (`DATABASE_URL` or `POSTGRES_URL`); `BETTER_AUTH_SECRET`; `ADMIN_EMAILS`; `CRON_SECRET`; `REVALIDATE_SECRET` | `BETTER_AUTH_SECRET` must be a non-placeholder random value with at least 32 characters. `DATABASE_URL` takes precedence; use the pooled URL for runtime queries. `ADMIN_EMAILS` is a comma-separated allowlist; verify the account's email before it receives the admin role. |
| Web + admin | API service binding, which supplies `API_INTERNAL_URL` | Do not hard-code the public site URL for service-to-service API calls when using Vercel Services. The examples default to localhost for local development. |
| Web + API | `SITE_URL`, `BETTER_AUTH_URL` when using a custom production domain | These may be omitted on Vercel when using the deployment URL; set both to the same canonical HTTPS origin for a custom domain. |
| Web | `REVALIDATE_SECRET` | Must match the API value. The web endpoint is disabled (404) when unset. |
| API | `WEB_REVALIDATE_URL` or a reachable web deployment URL, plus `VERCEL_AUTOMATION_BYPASS_SECRET` when that URL is protected | The API can derive the web URL from the deployment in the common same-domain setup. Since service bindings cannot be circular, don't configure an API-to-web binding; protected previews need the bypass secret. Cache revalidation is otherwise disabled. |
| API | `MAILER_DRIVER=resend` + `RESEND_API_KEY`, or `MAILER_DRIVER=smtp` + `SMTP_URL`; optionally `MAIL_FROM` | Without a delivery provider, the default `console` driver does not send verification or password-reset email. |
| API | `STORAGE_DRIVER=vercel-blob` + `BLOB_READ_WRITE_TOKEN` | Required for persistent uploads on Vercel. Without Blob, reads work but uploads return `503`. |
| Web + admin | `NEXT_PUBLIC_AUTH_<PROVIDER>=1` when enabling a configured OAuth provider | Each also needs the matching provider client ID and secret on the API. These flags are inlined at build time; redeploy after changing them. |

Embeddings (`EMBEDDING_API_KEY`), newsletters (`LISTMONK_*`), database CA verification
(`DATABASE_SSL_CA`), and build-time migration/seed options are feature-specific; configure only when using them. `CRON_SECRET`
protects the cron routes, while `REVALIDATE_SECRET` enables cache invalidation; both are required for those production features,
but do not prevent the rest of the app from starting.

### Social sign-in
Each provider needs its `<NAME>_CLIENT_ID` + `<NAME>_CLIENT_SECRET` (API) and `NEXT_PUBLIC_AUTH_<NAME>=1` (shows the button on the site and the admin login; read at **build** time, so redeploy after changing it).
`<NAME>` is `GOOGLE`, `GITHUB`, `LINKEDIN` or `DISCORD`. Register these callback URLs (the origin must equal `BETTER_AUTH_URL`), with `<name>` in lower case:

* Production: `https://your-domain/api/auth/callback/<name>`
* Preview: `https://your-preview-domain/api/auth/callback/<name>`, registered as separate apps
* Local: `http://localhost:3000/api/auth/callback/<name>`

| Provider | Where | Notes |
| --- | --- | --- |
| Google | [Google Cloud console](https://console.cloud.google.com/auth/clients) → OAuth client, type *Web application* | Configure the consent screen first and publish it; in *Testing* only listed test users can sign in. |
| GitHub | [Developer settings](https://github.com/settings/developers) → *OAuth Apps* (not *GitHub Apps*) | Register one app for production and a second one for localhost. |
| LinkedIn | [Developer portal](https://www.linkedin.com/developers/apps) → *Create app* | *Products* tab: add **Sign In with LinkedIn using OpenID Connect**. Callback URLs go in the *Auth* tab. |
| Discord | [Developer portal](https://discord.com/developers/applications) → *New Application* → *OAuth2* | Callback URLs go in *Redirects*. No bot needed. |

The changing `*.vercel.app` preview URLs cannot be registered, so attach a fixed domain to the preview branch, set `SITE_URL` and `BETTER_AUTH_URL` to it, and scope each set of credentials to its own environment. Try each button once after setup.
If a provider reports the email as unverified, the user must click our verification mail before getting a session. Signing in with another provider joins the existing account only when the email is verified on both sides.

### Adapters
The API reaches every swappable backend through one interface on `deps`, so the same code runs under docker compose (local disk) and on Vercel. Auth and Postgres are the same in both.

| Capability | Interface | Env var | Drivers |
| --- | --- | --- | --- |
| Post vectors (storage + similarity search) | `deps.vectors` (`services/vectors/types.ts`) | none | pgvector in the app's Postgres |
| Media files | `deps.storage` (`services/storage/types.ts`) | `STORAGE_DRIVER` | `local`, `vercel-blob` |
| Embedding generation | `deps.embeddings` | `EMBEDDING_API_*` | OpenAI-compatible, disabled |
| Mail / newsletters | `deps.mailer`, `deps.newsletter` | `MAILER_DRIVER`, `LISTMONK_*` | see above |

The posts and admin services never write vector SQL. Reads degrade (search → full-text, related → tag overlap) if the vector store fails.

The first admin: sign up with an address listed in `ADMIN_EMAILS` and verify the email (or `pnpm --filter @blog/api make-admin you@example.com`).

## 3. Listmonk
Run listmonk in a container host (Railway / Fly.io / Render): see `docker-compose.yml` and `docs/NEWSLETTERS.md`. Only the API talks to it.

## 4. Cron
`vercel.json` ships a **daily** cron hitting `/api/cron/publish-scheduled` (Vercel Hobby only allows daily crons). It publishes due scheduled posts and sends due newsletters.
For minute-level precision use Vercel Pro (`* * * * *`) or an external scheduler calling the URL with `Authorization: Bearer $CRON_SECRET`.

## 5. Local single-origin dev
Without Docker: any local Postgres with pgvector, `cp .env.example .env`, `pnpm install`, `pnpm db:migrate && pnpm db:seed`, `pnpm dev`
(web :3000 proxies `/api` → :4000 and `/admin` → :3001; open http://localhost:3000).
With Docker (full stack behind a Caddy reverse proxy that mirrors the Vercel Services routing): `docker compose up --build`, see [`LOCAL_DEV.md`](LOCAL_DEV.md).

## Vercel Services notes (learned from real preview deployments)
* Use `services` + top-level `rewrites` (the `experimentalServices` / `routePrefix` form is deprecated). Rewrites hand the ORIGINAL path to the service, so the API keeps its `/api` prefix and admin keeps its `/admin` basePath.
* A service `entrypoint` is validated BEFORE the build, so it cannot point into `dist/`. `apps/api/entry.cjs` is a committed shim that requires the tsup bundle `dist/index.cjs`.
* `bindings` inject an absolute internal URL (e.g. `https://api.<id>.services.vercel-infra.com`) that is not subject to Deployment Protection: web and admin get `API_INTERNAL_URL` this way.
* Bindings must not be circular (`CIRCULAR_SERVICE_BINDING`), so the API cannot bind web. It revalidates web via the deployment URL and the `x-vercel-protection-bypass` header (`VERCEL_AUTOMATION_BYPASS_SECRET`, create it once under Project → Deployment Protection → Protection Bypass for Automation).
* **Image sizes:** Vercel's optimizer isn't attached to a service behind a rewrite (`/_next/image` and `/_vercel/image` answer 404; checked again in December 2026). `next/image` therefore asks the API: `GET /api/media/resized/<width>/<key>` makes a smaller WebP of an uploaded picture, and the CDN keeps it until the next deployment. GIFs and pictures from other sites are sent as they are, and so are files in `public/`: size those before adding them. Uploads are capped at 4 MB.
* **Only `main` and `full-application` deploy** (`git.deploymentEnabled` in `vercel.json`). Every preview build migrates the one preview database, so other branches must not build. A branch needs this file to be covered by the rule.
* **Better Auth keeps its own per-instance limiter** (e.g. 3 sign-ins per 10 s per IP); our shared Postgres-backed limiters sit on top for comments, subscribe and auth writes.
* **Previews run `pnpm db:migrate` and (optionally) the preview seed at API build time** (`packages/db/src/migrate-on-build.ts`): `SEED_ON_BUILD=1`, `SEED_ADMIN_EMAIL/PASSWORD`, `SEED_READER_EMAIL/PASSWORD`. Production builds migrate only with `MIGRATE_ON_BUILD=1` and never seed.
* **End-to-end tests for a preview** live in `e2e/preview/` (`preview.e2e.mjs`, `deep.e2e.mjs`, `browser.e2e.mjs`); they need `BASE`, `BYPASS` (Protection Bypass for Automation secret) the seeded account credentials (`ADMIN_EMAIL/PASSWORD`, `READER_EMAIL/PASSWORD`), `CRON_SECRET` and `MAILER_DRIVER=resend` on the deployment (test mail goes to `delivered+…@resend.dev`), and can be run from a Vercel Sandbox because third-party networks may block `*.vercel.app`.
