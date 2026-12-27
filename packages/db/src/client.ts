import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { ConnectionOptions } from "node:tls";
import * as schema from "./schema/index";

export const DEFAULT_DATABASE_URL = "postgres://blog:blog@localhost:5432/blog";
export const DEFAULT_TEST_DATABASE_URL = "postgres://blog:blog@localhost:5432/blog_test";

export type Schema = typeof schema;
export type Database = NodePgDatabase<Schema> & { $client: pg.Pool };
/** Either the database or a transaction handle (what repositories/services should accept). */
export type DbOrTx = Pick<Database, "select" | "insert" | "update" | "delete" | "execute" | "transaction" | "query">;

export interface CreateDbOptions {
  /** Max pool size. Default: env DATABASE_POOL_MAX, else 10 (3 on Vercel, where every instance has its own pool). */
  max?: number;
  /** Default 10 s (5 s on Vercel) so idle connections do not pile up on a small managed-Postgres connection budget. */
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
  /** Override TLS detection (see `resolveSsl`). `true` = whatever the URL/env imply, defaulting to strict verification. */
  ssl?: boolean | ConnectionOptions;
  /** Log drizzle queries. */
  logger?: boolean;
  applicationName?: string;
}

export interface DbHandle {
  db: Database;
  pool: pg.Pool;
  /** Ends the pool. Safe to call multiple times. */
  close(): Promise<void>;
}

type Env = Record<string, string | undefined>;
const nonEmpty = (...values: (string | undefined)[]): string | undefined => values.map((v) => v?.trim()).find(Boolean);

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** Runtime URL: `DATABASE_URL`, else `POSTGRES_URL` (Vercel's Neon integration injects both, pooled). `undefined` when neither is set. */
export function resolveDatabaseUrl(env: Env = process.env): string | undefined {
  return nonEmpty(env.DATABASE_URL, env.POSTGRES_URL);
}

/** Direct (session) URL: `DATABASE_URL_UNPOOLED`, else the integration's `POSTGRES_URL_NON_POOLING`. */
export function resolveUnpooledUrl(env: Env = process.env): string | undefined {
  return nonEmpty(env.DATABASE_URL_UNPOOLED, env.POSTGRES_URL_NON_POOLING);
}

/**
 * True when the endpoint is a transaction-mode pooler, i.e. no session state survives between statements: a `-pooler` host
 * (Neon's PgBouncer) or an explicit `pgbouncer=true`.
 */
export function isPooledUrl(url: string): boolean {
  const u = parse(url);
  return Boolean(u && (u.hostname.includes("-pooler") || u.searchParams.get("pgbouncer") === "true"));
}

/**
 * True for a database on this machine or in the same Docker network: loopback, or a host name without a dot (a compose service
 * such as `db`). Anything else, including a URL that cannot be parsed, counts as remote.
 */
export function isLocalDatabaseUrl(url: string): boolean {
  const u = parse(url);
  const host = u?.hostname.toLowerCase();
  if (!host || u?.searchParams.has("host")) return false; // `?host=` overrides the host in `pg`
  return host === "[::1]" || /^127(\.\d{1,3}){3}$/.test(host) || /^[a-z0-9_-]*[a-z_-][a-z0-9_-]*$/.test(host);
}

/** The URL schema migrations should use: the direct URL (session advisory lock works there), else the runtime URL, else the local default. */
export function migrationDatabaseUrl(env: Env = process.env): string {
  return resolveUnpooledUrl(env) ?? resolveDatabaseUrl(env) ?? DEFAULT_DATABASE_URL;
}

/** `scheme://***@host/db?...`: safe to log even when the password contains a raw `@`, `/` or `#`. */
export function redactUrl(url: string): string {
  return url.replace(/^([a-z][a-z0-9+.-]*:\/\/).*@/i, "$1***@");
}

/** `host:port/db` of a URL (no credentials, no query) for log lines. */
export function describeUrl(url: string): string {
  const u = parse(url);
  return u ? `${u.hostname}${u.port ? `:${u.port}` : ""}${u.pathname}` : "<unparseable url>";
}

/** Replace the URL's password (raw and percent-decoded) in free text, e.g. a driver error message. */
export function scrubSecrets(text: string, url: string): string {
  const u = parse(url);
  let out = text;
  for (const secret of u ? [u.password, safeDecode(u.password)] : []) if (secret) out = out.split(secret).join("***");
  return out.split(url).join(redactUrl(url));
}

function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/** PEM, or base64 of a PEM (what you can paste into a single-line env var). `\n` escapes are accepted. */
export function parseCa(value: string | undefined): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  const pem = raw.includes("-----BEGIN") ? raw : Buffer.from(raw, "base64").toString("utf8");
  if (!pem.includes("-----BEGIN")) throw new Error("DATABASE_SSL_CA is neither a PEM certificate nor a base64-encoded PEM");
  return pem.replace(/\\n/g, "\n").trim();
}

/**
 * TLS settings for a URL. `sslmode=require` means strict verification against the system CAs (Neon's certificates pass it).
 * `DATABASE_SSL=no-verify` is the explicit escape hatch (encrypted, server identity not checked). `DATABASE_SSL_CA` (PEM or
 * base64 PEM) verifies against a private CA; add `DATABASE_SSL=verify-ca` (or `sslmode=verify-ca`) to check the chain but not the hostname.
 */
export function resolveSsl(url: string, env: Env = process.env): false | ConnectionOptions {
  const u = parse(url);
  if (!u) return false;
  const override = env.DATABASE_SSL?.trim().toLowerCase();
  const mode = u.searchParams.get("sslmode")?.toLowerCase();
  const noVerify = override === "no-verify";
  const tls = noVerify || (mode ? !["disable", "allow", "prefer"].includes(mode) : false) || u.searchParams.get("ssl") === "true";
  if (!tls) return false;
  if (noVerify) return { rejectUnauthorized: false };
  const ca = parseCa(env.DATABASE_SSL_CA);
  if (ca) return { ca, rejectUnauthorized: true, ...(override === "verify-ca" || mode === "verify-ca" ? { checkServerIdentity: () => undefined } : {}) };
  return { rejectUnauthorized: true };
}

/**
 * Parameters that are not libpq/pg options and must not reach `pg`: Prisma/PgBouncer hints
 * (`pgbouncer`, `connection_limit`, `pool_timeout`, `statement_cache_size`, `schema`) and the TLS flags `resolveSsl` already consumed.
 */
const STRIPPED_PARAMS = ["pgbouncer", "connection_limit", "pool_timeout", "statement_cache_size", "schema", "sslmode", "ssl"];

/** The URL handed to `pg`: unknown/consumed query parameters removed, everything else (credentials included) untouched. */
export function cleanConnectionString(url: string): string {
  const u = parse(url);
  if (!u) return url;
  for (const p of STRIPPED_PARAMS) u.searchParams.delete(p);
  return u.toString();
}

/**
 * Create a drizzle instance on a plain `pg` Pool. Works behind a transaction-mode pooler (PgBouncer, e.g. Neon's `-pooler` hosts):
 * no session-level state is used and prepared statements are not named (drizzle only names them for an explicit `.prepare(name)`,
 * which this codebase never calls), so transaction pooling is fine.
 * Never add `SET ...`, `LISTEN`, session advisory locks or startup `options` (e.g. `statement_timeout`) here: the pooler rejects
 * or silently mis-routes them. Per-statement limits belong inside a transaction (`SET LOCAL`).
 */
export function createDb(url: string = resolveDatabaseUrl() ?? DEFAULT_DATABASE_URL, options: CreateDbOptions = {}): DbHandle {
  const onVercel = Boolean(process.env.VERCEL);
  const envMax = Number(process.env.DATABASE_POOL_MAX);
  const max = options.max ?? (Number.isFinite(envMax) && envMax > 0 ? envMax : onVercel ? 3 : 10);
  const resolved = resolveSsl(url);
  const ssl = options.ssl === undefined ? resolved : options.ssl === true ? resolved || { rejectUnauthorized: true } : options.ssl;

  const pool = new pg.Pool({
    connectionString: cleanConnectionString(url),
    max,
    idleTimeoutMillis: options.idleTimeoutMillis ?? (onVercel ? 5_000 : 10_000),
    connectionTimeoutMillis: options.connectionTimeoutMillis ?? 10_000,
    allowExitOnIdle: true,
    // Poolers reject or ignore startup parameters they do not track: skip the optional one there.
    ...(isPooledUrl(url) ? {} : { application_name: options.applicationName ?? "blog" }),
    ssl: ssl || undefined,
  });
  // An idle client erroring (e.g. server restart) must not crash the process.
  pool.on("error", (err) => {
    console.error(JSON.stringify({ level: 50, msg: "database idle client error", err: scrubSecrets(err.message, url) }));
  });

  const db = drizzle(pool, { schema, logger: options.logger ?? false }) as Database;
  let closed = false;
  return {
    db,
    pool,
    async close() {
      if (closed) return;
      closed = true;
      await pool.end();
    },
  };
}

const globalKey = Symbol.for("@blog/db.singleton");
type GlobalWithDb = typeof globalThis & { [globalKey]?: DbHandle & { url: string } };

/** Process-wide singleton (survives hot reload). Uses DATABASE_URL (else POSTGRES_URL). */
export function getDb(): Database {
  return getDbHandle().db;
}

export function getDbHandle(): DbHandle {
  const g = globalThis as GlobalWithDb;
  const url = resolveDatabaseUrl() ?? DEFAULT_DATABASE_URL;
  const existing = g[globalKey];
  if (existing && existing.url === url) return existing;
  const handle = { ...createDb(url), url };
  g[globalKey] = handle;
  return handle;
}

/** Close the singleton (scripts / graceful shutdown). */
export async function closeDb(): Promise<void> {
  const g = globalThis as GlobalWithDb;
  const existing = g[globalKey];
  if (existing) {
    delete g[globalKey];
    await existing.close();
  }
}
