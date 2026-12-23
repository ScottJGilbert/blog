import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { loadConfig, missingConfig } from "../../src/config";
import type { VectorStore } from "../../src/services/vectors";
import { buildTestApp, type TestApp } from "../helpers";
import { BASE, ensureAuthor, FakeEmbeddings, insertPost } from "./fixtures";

const down = async (): Promise<never> => {
  throw new Error("vector store down");
};
const brokenVectors: VectorStore = { contentHashes: down, has: down, upsert: down, remove: down, similarTo: down, search: down };

let t: TestApp;
beforeAll(async () => {
  t = await buildTestApp({ deps: { now: () => BASE, embeddings: new FakeEmbeddings(), vectors: brokenVectors } });
});
afterAll(() => t.close());
beforeEach(async () => {
  await t.reset();
  await ensureAuthor(t);
});

describe("a failing vector store", () => {
  it("never breaks reads (search → full-text, related → tags)", async () => {
    await insertPost(t, { slug: "alpha-one", title: "alpha one", markdown: "alpha body" });
    await insertPost(t, { slug: "alpha-two", title: "alpha two", markdown: "alpha too" });
    const search = await request(t.app).get("/api/search").query({ q: "alpha" });
    expect(search.status).toBe(200);
    expect(search.body.data.length).toBe(2);
    const related = await request(t.app).get("/api/posts/alpha-one/related");
    expect(related.status).toBe(200);
  });
});

describe("DATABASE_URL aliasing", () => {
  const PROD = { NODE_ENV: "production", BETTER_AUTH_SECRET: "s".repeat(40), SITE_URL: "https://blog.example.org" };
  const POOLED = "postgres://owner:pw@ep-x-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require";

  it("falls back to POSTGRES_URL; an explicit DATABASE_URL wins; neither is reported as missing", () => {
    expect(loadConfig({ ...PROD, POSTGRES_URL: POOLED }).databaseUrl).toBe(POOLED);
    expect(loadConfig({ ...PROD, DATABASE_URL: "postgres://a/b", POSTGRES_URL: POOLED }).databaseUrl).toBe("postgres://a/b");
    const env = { ...PROD, POSTGRES_URL: POOLED };
    expect(missingConfig(loadConfig(env), env)).not.toContain("DATABASE_URL");
    expect(missingConfig(loadConfig(PROD), PROD)).toContain("DATABASE_URL");
  });
});
