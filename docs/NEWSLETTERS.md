# Newsletters (listmonk)

Newsletters are delivered by [listmonk](https://listmonk.app) (a self-hosted container). **Only the API talks to it**; the web and
admin apps never see its URL or credentials. Without `LISTMONK_URL` the API runs a no-op provider: everything else keeps working and
the admin UI shows "not configured" warnings instead of pretending an issue was sent.

listmonk is also the **only place subscribers are stored**. The blog keeps no copy: the account page, the home page and the footer ask
listmonk (through the API) whether the signed-in reader is on the list.

```
reader, signed in ──subscribe / unsubscribe──▶ API ──▶ listmonk list
reader, any email ──unsubscribe link─────────▶ listmonk's own page (no sign-in)
admin ──send──▶ API ──create + start campaign─▶ listmonk ──SMTP──▶ subscribers
Resend ──bounce / complaint webhook──▶ API /api/webhooks/resend ──▶ listmonk /webhooks/bounce
```

## 1. Run it locally

```bash
docker compose --profile newsletters up -d   # whole stack + listmonk-db + listmonk (see docs/LOCAL_DEV.md); add `db` only to start just the database
open http://localhost:9000      # admin / listmonk-admin  (set in docker-compose.yml, DEV ONLY)
```

`docker-compose.yml` starts `listmonk/listmonk:latest` with `./listmonk --install --idempotent --yes` (creates the schema on first start,
does nothing afterwards) against its own `postgres:16` (`listmonk-db`). Configuration is `docker/listmonk/config.toml`; every key can be
overridden with `LISTMONK_<section>__<key>` environment variables. The app database (`db`, `pgvector/pgvector:pg16`) is separate and gets
`blog` + `blog_test` databases and the `vector` extension from `docker/initdb/01-databases.sql`.

Mail: listmonk sends through SMTP. The compose stack already runs Mailpit (http://localhost:8025): set **Settings → SMTP** in listmonk to host `mailpit`, port `1025`, auth `none`.

## 2. Create the API user and token

listmonk API users authenticate with a token (the blog needs listmonk ≥ 5; tested with 6.2):

1. In listmonk: **Admin → Users → New** (older versions: **Settings → API**).
2. Type **API**, username e.g. `blog`, give it a role that allows `lists:get_all`, `lists:manage_all`, `subscribers:get_all`,
   `subscribers:manage`, `campaigns:get_all`, `campaigns:manage_all`, `campaigns:send`, `templates:get`, `templates:manage` and
   `webhooks:post_bounce`.
3. Save and **copy the token now** – it is shown once.

The API sends `Authorization: token <user>:<token>`. HTTP basic auth with the same pair is also accepted by listmonk; set
`LISTMONK_AUTH_SCHEME=basic` if you sit behind something that rewrites the `token` scheme.

Create the mailing list (**Lists → New**, type *private*, opt-in *single* – accounts have a verified address already, see §4) and note its numeric
id. **Preview and production share one listmonk but need a list each**, so set `LISTMONK_LIST_ID` differently in the two. If you skip this the API finds or creates a list called **"Blog newsletter"** by itself.

## 3. Environment variables (`apps/api/.env`)

| Variable | Meaning |
| --- | --- |
| `LISTMONK_URL` | Base URL of listmonk, e.g. `http://localhost:9000` (no trailing path). Unset ⇒ no-op provider. |
| `LISTMONK_USER` | API user name. |
| `LISTMONK_API_TOKEN` | API token of that user. |
| `LISTMONK_LIST_ID` | Numeric id of the list subscribers are added to (optional, see above). |
| `RESEND_WEBHOOK_SECRET` | Signing secret (`whsec_…`) of the Resend webhook, see §5. |
| `NEWSLETTER_POSTAL_ADDRESS` | Postal address for the footer of every issue, `\|` between lines. Anti-spam laws (CAN-SPAM) require one; a PO box is fine. |
| `LISTMONK_AUTH_SCHEME` | `token` (default) or `basic`. |
| `LISTMONK_TEMPLATE_ID` | Campaign template to use. Default: the API creates a pass-through template `blog-raw` (`{{ template "content" . }}`) so its complete HTML document is not wrapped a second time. |
| `LISTMONK_FROM_EMAIL` | `from_email` of campaigns, e.g. `Scott <news@example.com>` (default: the listmonk default). |
| `SITE_URL` | Base for absolute links/images inside the newsletter HTML. |
| `CRON_SECRET` | Needed for scheduled newsletters (see §6). |

`GET /api/admin/system` (admin settings page) shows `newsletter: { provider: "listmonk" | "noop", configured }`.

## 4. Subscribing and unsubscribing

* `GET|PUT /api/me/subscription` (`{ subscribed }`) reads and changes the signed-in account's membership of the list. Changing it needs a
  **verified** email address, which is why there is no second confirmation email. Answers: `subscribed`, `not_subscribed`, `blocked` (the address
  is blocklisted in listmonk after a bounce or complaint; it can only be unblocked there) and `unavailable`.
* Every issue carries an unsubscribe link and one-click `List-Unsubscribe` headers, both served by listmonk without signing in. They only
  affect the list the issue was sent to.
* Deleting an account removes the address from the list, and from listmonk altogether when it is on no other list. If listmonk cannot be reached,
  readers are asked to try again, so nobody's address is left behind.

Settings in listmonk that this relies on:

| Where | Set to |
| --- | --- |
| Settings → General → Root URL | listmonk's public URL (unsubscribe links are built from it) |
| Settings → General → public subscription page | off (sign-up happens on the blog) |
| Settings → Privacy → Include `List-Unsubscribe` header | on |
| Settings → Privacy → Allow blocklisting | **off**: a reader who ticks it could not subscribe again from the blog |
| Settings → Privacy → Allow preferences | off (there is one list, so Unsubscribe is enough) |
| Settings → Privacy → Allow export / wiping | optional. Export emails the reader what listmonk holds on them as JSON; wiping deletes them from listmonk, from every list. Both off keeps the page to a single Unsubscribe button |
| Settings → Bounces | bounce processing and bounce webhooks on; *hard* 1 → blocklist, *complaint* 1 → blocklist, *soft* → none |
| Settings → Appearance → Public → Custom CSS | contents of [`docker/listmonk/public.css`](../docker/listmonk/public.css) |

## 5. Bounces and complaints

Mail leaves through Resend, so Resend is what hears about bounces. In Resend: **Webhooks → Add**, endpoint `https://<site>/api/webhooks/resend`, events
`email.bounced`, `email.complained` and `email.suppressed`; put the signing secret in `RESEND_WEBHOOK_SECRET`. The API checks the signature and
passes the report on to listmonk, storing nothing itself; listmonk ignores addresses it does not know.

A Resend webhook covers the whole Resend account, so **one webhook on one deployment is enough** for a shared listmonk. On a preview behind Deployment
Protection append `?x-vercel-protection-bypass=<secret>` to the endpoint URL.

## 6. Sending, scheduling, statistics

Admin → Newsletters:

1. **Create** a draft: blank (Lexical editor) or from a post (`postId`: subject you type, preheader = excerpt, body = title + date, author and reading time + cover + post +
   "Read online" link). The HTML snapshot (`@blog/content` *email* target, 600 px table layout, absolute URLs, footer with `{{ UnsubscribeURL }}`
   and `{{ MessageURL }}`) is regenerated on every save. Stray `{{` in your text is escaped so it cannot break listmonk's Go templates.
   Images uploaded in the composer are moved to media storage on save, as for posts (mail clients do not show embedded `data:` images).
2. **Preview** (`POST /:id/preview`) – tags replaced by inert links.
3. **Test** (`POST /:id/test {email}`) – one copy to one address, 5 per minute per admin. listmonk only sends tests to *existing* subscribers, so the
   address is created in listmonk (without list membership) first, and the test goes through a temporary draft campaign that is removed again.
4. **Send** (`POST /:id/send`) – `draft|scheduled|failed → sending → sent|failed`, idempotent: sending a `sent` newsletter returns it unchanged,
   a `sending` one answers 409, two concurrent calls create one campaign. The response is `{ newsletter, provider, warning }`:
   * `provider: "noop"` + warning → nothing delivered, status unchanged (configure listmonk first).
   * provider error → HTTP 200, `newsletter.status: "failed"`, `newsletter.stats.error` and `warning` explain; fix and send again. If the campaign
     was created but not started, the retry starts the *same* campaign (no duplicates).
5. **Schedule** (`POST /:id/schedule {scheduledFor}`, future date, requires a configured provider). `POST /:id/unschedule` returns it to draft.
   Scheduled issues are sent by the cron job below.
6. **Stats** (`GET /:id/stats`) pulls `sent / toSend / views / clicks / bounces` from listmonk and caches them in `newsletter.stats`
   (when listmonk is unreachable the cached values come back with `stale: true`).

### Cron

`POST|GET /api/cron/publish-scheduled` (`Authorization: Bearer $CRON_SECRET`) publishes due scheduled posts **and** sends due scheduled
newsletters; it is safe to call concurrently. On Vercel add to `vercel.json`:

```json
{ "crons": [{ "path": "/api/cron/publish-scheduled", "schedule": "* * * * *" }] }
```

(Vercel Hobby only allows daily schedules; use any external scheduler hitting the URL every minute otherwise.) Vercel sends the
`Authorization: Bearer` header automatically when the project env var `CRON_SECRET` is set. A newsletter stuck in `sending` for 30 minutes
(crashed run) is moved to `failed` by the next run so it can be re-sent.

### Images and embeds

* Mail clients load images without signing in, so they must be public. Uploads in Vercel Blob are. Paths on the site itself (`/demo/…`, local
  uploads) are made absolute with `SITE_URL`: on a preview behind Deployment Protection they show in the admin preview but not in an inbox.
* Images are sent in the format they were uploaded in. Outlook for Windows (the classic app) does not show WebP or AVIF; JPEG, PNG and GIF work everywhere.
* Mail clients remove iframes, so embeds are redrawn to look like the real ones (`apps/api/src/services/newsletter/embeds.ts`). On save the API asks
  the public oEmbed services of X, YouTube and Figma for the text, title and picture, and keeps them with the newsletter (`embeds` column), so the
  preview, the test and the issue are the same. Pictures are stored in the media library as PNG/JPEG ("Email preview: …"); do not delete them after sending.
  * X gives out the text, author and date, but no avatar, pictures or like count.
  * Figma files must be viewable by anyone with the link.
  * What cannot be fetched (deleted, private, service down) becomes a box with a link, and is tried again at the next preview, test or send.
* The leaf, X, Figma and "opens in a new tab" pictures are PNG files in `apps/web/public/email`, so they too are missing in mail sent from a protected preview.

### Reviewing the design

`pnpm --filter @blog/api email-review [dir]` builds a static page with all emails (sample posts, every block type, a stress test, confirm email, reset
password) at phone, tablet and desktop widths. Click an element to comment on it; "Copy feedback" copies all comments as Markdown. It shows what
a browser makes of the emails, not Gmail, Apple Mail or Outlook: check those with a test send.

## 7. Production hosting

* Run listmonk as a container on a host that is **not** Vercel (it is a long-running Go server): Railway, Fly.io, Render, a small VPS …
  Use the `listmonk/listmonk` image with its own Postgres (managed Postgres from the host, or Neon – a *separate* database from the blog).
  First deploy: command `./listmonk --install --idempotent --yes && ./listmonk`, then keep the normal start command.
* Configure through environment variables (`LISTMONK_app__address=0.0.0.0:9000`, `LISTMONK_db__host/port/user/password/database/ssl_mode`,
  `LISTMONK_ADMIN_USER`/`LISTMONK_ADMIN_PASSWORD` for the first admin). Put it behind HTTPS and set **Settings → General → Root URL** to its public URL
  (unsubscribe/tracking links are built from it).
* Restrict access: the admin UI and API are only needed by you and the blog API. Use a strong admin password, an API user with the minimal role
  (§2), and – where the host allows – private networking or an IP allow-list for the API port.
* **SMTP**: Settings → SMTP in listmonk. Use a transactional provider (SES, Postmark, Resend SMTP, Mailgun …), authenticate your sending domain (SPF, DKIM,
  DMARC) and set the from address (`LISTMONK_FROM_EMAIL` or the listmonk default). The blog's own transactional mail (verification, reset)
  uses the separate `MAILER_DRIVER` setting.
* Set on the Vercel project: `LISTMONK_URL` (public https URL), `LISTMONK_USER`, `LISTMONK_API_TOKEN`, `LISTMONK_LIST_ID`, `RESEND_WEBHOOK_SECRET`, `NEWSLETTER_POSTAL_ADDRESS`, `CRON_SECRET`.
* Backups: back up the listmonk database. It is the only copy of the subscriber list.
* listmonk has to be running for readers to subscribe or unsubscribe and for unsubscribe links to work, so the host must not pause it when idle or out of credit.

## 8. Testing

`apps/api/test/fakes/listmonk.ts` is an in-process fake of the listmonk endpoints used (lists, subscribers, templates, campaigns, tests) with failure
injection; `test/admin/listmonk-provider.test.ts` covers the provider (auth schemes, 409 handling, retries/back-off, timeouts) and
`test/admin/newsletters.test.ts` / `cron.test.ts` the admin routes and the scheduled sends against it. No real listmonk is needed to run the suite.
