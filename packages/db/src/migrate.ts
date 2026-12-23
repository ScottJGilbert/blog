import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb, describeUrl, isPooledUrl, migrationDatabaseUrl, scrubSecrets, type Database } from "./client";

export const MIGRATIONS_FOLDER = fileURLToPath(new URL("../drizzle", import.meta.url));

/** Arbitrary constant: pg advisory lock key so concurrent deploys/test workers don't race migrations. */
const MIGRATION_LOCK_KEY = 0x626c6f67; // "blog"

/**
 * Apply all pending migrations (idempotent). Takes an advisory lock so concurrent runners serialise.
 * The lock is session-level, so it is only taken on a direct connection (a transaction-mode pooler would release it at once or
 * leak it to another client): run migrations with `DATABASE_URL_UNPOOLED`. Nothing else here is session-scoped: drizzle runs all
 * pending migrations in ONE transaction, so a transaction-mode pooler is fine without the lock.
 */
export async function runMigrations(db: Database, migrationsFolder: string = MIGRATIONS_FOLDER, opts: { lock?: boolean } = {}): Promise<void> {
  if (opts.lock === false) return migrate(db, { migrationsFolder });
  const client = await db.$client.connect();
  try {
    await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK_KEY]);
    try {
      await migrate(db, { migrationsFolder });
    } finally {
      await client.query("select pg_advisory_unlock($1)", [MIGRATION_LOCK_KEY]);
    }
  } finally {
    client.release();
  }
}

export interface MigrateUrlOptions {
  connectionTimeoutMillis?: number;
  log?: (message: string) => void;
}

/** Migrate one database. Errors are rethrown with the URL's password scrubbed. */
export async function migrateUrl(url: string, opts: MigrateUrlOptions = {}): Promise<void> {
  const log = opts.log ?? ((m) => console.log(`[db] ${m}`));
  const pooled = isPooledUrl(url);
  log(`migrating ${describeUrl(url)}`);
  if (pooled) log("migrating through a transaction-mode pooler without advisory lock; prefer DATABASE_URL_UNPOOLED / POSTGRES_URL_NON_POOLING");
  const handle = createDb(url, { max: 2, connectionTimeoutMillis: opts.connectionTimeoutMillis });
  try {
    await runMigrations(handle.db, MIGRATIONS_FOLDER, { lock: !pooled });
  } catch (err) {
    const clean = new Error(scrubSecrets(errorText(err), url));
    clean.name = err instanceof Error ? err.name : "Error";
    throw clean;
  } finally {
    await handle.close();
  }
}

/** An error's message plus those of its `cause` chain (drizzle wraps driver errors in "Failed query: ..."). */
export function errorText(err: unknown): string {
  const parts: string[] = [];
  for (let cur: unknown = err, i = 0; cur && i < 4; i++) {
    parts.push(cur instanceof Error ? cur.message : String(cur));
    cur = (cur as { cause?: unknown }).cause;
  }
  return [...new Set(parts)].join(" <- ");
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  migrateUrl(migrationDatabaseUrl())
    .then(() => console.log("[db] migrations applied"))
    .catch((err) => {
      console.error("[db] migration failed:", err instanceof Error ? err.message : err);
      process.exitCode = 1;
    });
}
