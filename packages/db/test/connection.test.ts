import { describe, expect, it } from "vitest";
import pg from "pg";
import {
  cleanConnectionString,
  createDb,
  describeUrl,
  isLocalDatabaseUrl,
  isPooledUrl,
  migrationDatabaseUrl,
  parseCa,
  redactUrl,
  resolveDatabaseUrl,
  resolveSsl,
  resolveUnpooledUrl,
  scrubSecrets,
} from "../src/client";
import { migrateUrl } from "../src/migrate";

const POOLED = "postgres://owner:pw@ep-cool-name-123456-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require";
const DIRECT = "postgres://owner:pw@ep-cool-name-123456.us-east-1.aws.neon.tech/neondb?sslmode=require";
const PEM = "-----BEGIN CERTIFICATE-----\nMIIBfake\n-----END CERTIFICATE-----\n";

describe("env aliasing", () => {
  it("DATABASE_URL falls back to POSTGRES_URL, DATABASE_URL_UNPOOLED to POSTGRES_URL_NON_POOLING", () => {
    expect(resolveDatabaseUrl({ POSTGRES_URL: POOLED })).toBe(POOLED);
    expect(resolveDatabaseUrl({ DATABASE_URL: "postgres://a/b", POSTGRES_URL: POOLED })).toBe("postgres://a/b");
    expect(resolveDatabaseUrl({ DATABASE_URL: "  ", POSTGRES_URL: POOLED })).toBe(POOLED);
    expect(resolveDatabaseUrl({})).toBeUndefined();
    expect(resolveUnpooledUrl({ POSTGRES_URL_NON_POOLING: DIRECT })).toBe(DIRECT);
    expect(resolveUnpooledUrl({ DATABASE_URL_UNPOOLED: "postgres://a/b", POSTGRES_URL_NON_POOLING: DIRECT })).toBe("postgres://a/b");
  });

  it("ignores a store-prefixed URL: a second database left connected to the project must never be picked up", () => {
    expect(resolveDatabaseUrl({ OTHER_STORE_POSTGRES_URL: POOLED })).toBeUndefined();
    expect(resolveUnpooledUrl({ OTHER_STORE_POSTGRES_URL_NON_POOLING: DIRECT })).toBeUndefined();
  });

  it("migrations prefer the direct URL, then the pooled one, then the local default", () => {
    expect(migrationDatabaseUrl({ POSTGRES_URL: POOLED, POSTGRES_URL_NON_POOLING: DIRECT })).toBe(DIRECT);
    expect(migrationDatabaseUrl({ POSTGRES_URL: POOLED })).toBe(POOLED);
    expect(migrationDatabaseUrl({})).toBe("postgres://blog:blog@localhost:5432/blog");
  });

  it("detects transaction poolers", () => {
    expect(isPooledUrl(POOLED)).toBe(true);
    expect(isPooledUrl(DIRECT)).toBe(false);
    expect(isPooledUrl("not a url")).toBe(false);
  });

  it("tells a local database (loopback, compose service name) from a remote one; unparseable counts as remote", () => {
    for (const host of ["localhost", "LOCALHOST", "127.0.0.1", "[::1]", "db"]) expect(isLocalDatabaseUrl(`postgres://u:p@${host}:5432/blog`), host).toBe(true);
    for (const url of [POOLED, DIRECT, "postgres://u:p@10.0.0.5/blog", "postgres://u:p@2130706433/blog", "postgres://u:p@localhost.example.org/blog", "postgres://u:p@localhost/blog?host=prod.example.org", "nonsense", ""]) expect(isLocalDatabaseUrl(url), url).toBe(false);
  });
});

describe("TLS", () => {
  it("Neon URLs are verified against the system CAs", () => {
    expect(resolveSsl(POOLED, {})).toEqual({ rejectUnauthorized: true });
    expect(resolveSsl(DIRECT, {})).toEqual({ rejectUnauthorized: true });
  });

  it("DATABASE_SSL_CA (PEM or base64 PEM) turns on full verification", () => {
    for (const ca of [PEM, Buffer.from(PEM).toString("base64"), PEM.replace(/\n/g, "\\n")]) {
      expect(resolveSsl(POOLED, { DATABASE_SSL_CA: ca })).toEqual({ ca: PEM.trim(), rejectUnauthorized: true });
    }
    expect(() => parseCa("not a certificate")).toThrow(/neither a PEM/);
    expect(() => parseCa("not a certificate")).not.toThrow(/not a certificate/); // never echoes the value
  });

  it("verify-ca keeps chain verification but skips the hostname check", () => {
    const viaEnv = resolveSsl(POOLED, { DATABASE_SSL_CA: PEM, DATABASE_SSL: "verify-ca" }) as { checkServerIdentity?: () => unknown; rejectUnauthorized: boolean };
    expect(viaEnv.rejectUnauthorized).toBe(true);
    expect(viaEnv.checkServerIdentity?.()).toBeUndefined();
    const strict = resolveSsl(POOLED, { DATABASE_SSL_CA: PEM }) as { checkServerIdentity?: unknown };
    expect(strict.checkServerIdentity).toBeUndefined();
  });

  it("DATABASE_SSL=no-verify is the explicit escape hatch, for any host", () => {
    expect(resolveSsl("postgres://u:p@db.example.org/db?sslmode=require", { DATABASE_SSL: "no-verify" })).toEqual({ rejectUnauthorized: false });
    expect(resolveSsl(POOLED, { DATABASE_SSL: "no-verify", DATABASE_SSL_CA: PEM })).toEqual({ rejectUnauthorized: false });
  });

  it("never silently disables verification for other hosts, and honours sslmode=disable / local URLs", () => {
    expect(resolveSsl("postgres://u:p@db.example.org/db?sslmode=require", {})).toEqual({ rejectUnauthorized: true });
    expect(resolveSsl("postgres://u:p@db.example.org/db?ssl=true", {})).toEqual({ rejectUnauthorized: true });
    expect(resolveSsl("postgres://u:p@db.example.org/db", {})).toBe(false);
    expect(resolveSsl("postgres://blog:blog@localhost:5432/blog?sslmode=disable", {})).toBe(false);
    expect(resolveSsl(POOLED.replace("sslmode=require", "sslmode=disable"), {})).toBe(false);
    expect(resolveSsl("postgres://blog:blog@localhost:5432/blog", {})).toBe(false);
  });
});

describe("connection string", () => {
  it("strips pgbouncer / connection_limit and the consumed TLS flags, keeps everything else", () => {
    const cleaned = cleanConnectionString("postgres://u:p@h:6543/db?sslmode=require&pgbouncer=true&connection_limit=1&application_name=x&connect_timeout=5");
    expect(new URL(cleaned).searchParams.toString()).toBe("application_name=x&connect_timeout=5");
    expect(cleanConnectionString(POOLED)).toBe("postgres://owner:pw@ep-cool-name-123456-pooler.us-east-1.aws.neon.tech/neondb");
    expect(cleanConnectionString("not a url")).toBe("not a url");
  });

  it("createDb hands pg a clean string and a pooler-safe config", async () => {
    const h = createDb(POOLED);
    const o = h.pool.options as { connectionString: string; ssl: unknown };
    expect(o.connectionString).not.toMatch(/sslmode|pgbouncer/);
    expect(o.ssl).toEqual({ rejectUnauthorized: true });
    expect(h.pool.options).not.toHaveProperty("application_name");
    await h.close();
    const direct = createDb(DIRECT);
    expect(direct.pool.options).toHaveProperty("application_name", "blog");
    await direct.close();
  });

  it("percent-encoded @ # / : % in the password round-trip through pg", () => {
    const password = "p@ss#w/rd:1%2 &=?";
    const url = `postgres://owner:${encodeURIComponent(password)}@db.example.org:6543/neondb?sslmode=require`;
    const client = new pg.Client({ connectionString: cleanConnectionString(url) });
    expect(client.user).toBe("owner");
    expect(client.password).toBe(password);
    expect(client.host).toBe("db.example.org");
    expect(client.port).toBe(6543);
    expect(client.database).toBe("neondb");
    // a raw @ in the password is also understood (the last @ separates the host)
    const raw = new pg.Client({ connectionString: cleanConnectionString("postgres://owner:pa@ss@host.example.org:6543/neondb") });
    expect(raw.password).toBe("pa@ss");
    expect(raw.host).toBe("host.example.org");
  });

  it("never prints the password: redactUrl / describeUrl / scrubSecrets", () => {
    for (const pw of ["S3cr3t", "pa@ss", "p%40ss%23"]) {
      const url = `postgres://owner:${pw}@db.example.org:6543/neondb?sslmode=require`;
      expect(redactUrl(url)).toBe("postgres://***@db.example.org:6543/neondb?sslmode=require");
      expect(describeUrl(url)).toBe("db.example.org:6543/neondb");
      expect(scrubSecrets(`connect failed: ${url} (password ${pw})`, url)).not.toContain(pw);
    }
    expect(scrubSecrets("password p@ss#1 rejected", "postgres://u:p%40ss%231@h/db")).toBe("password *** rejected");
  });
});

describe("migrateUrl", () => {
  it("scrubs the password from the rethrown error", async () => {
    const url = "postgres://owner:Sup3rS3cret@127.0.0.1:1/neondb";
    const err = await migrateUrl(url, { log: () => undefined }).catch((e: Error) => e);
    expect((err as Error).message).toMatch(/ECONNREFUSED/);
    expect((err as Error).message).not.toContain("Sup3rS3cret");
  });
});
