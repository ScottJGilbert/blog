import { createHmac } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, user } from "@blog/db";
import { createLogger } from "../../src/logger";
import { ListmonkProvider } from "../../src/services/newsletter";
import { startFakeListmonk, type FakeListmonk } from "../fakes/listmonk";
import { anonAgent, buildTestApp, signUpAndSignIn, type TestApp } from "../helpers";
import { BASE } from "./fixtures";

const SECRET = `whsec_${Buffer.from("a-test-signing-key-of-some-length").toString("base64")}`;
const SUB = "/api/me/subscription";

let lm: FakeListmonk;
let t: TestApp;
let noop: TestApp;

beforeAll(async () => {
  lm = await startFakeListmonk({ user: "blog", token: "tok" });
  const newsletter = new ListmonkProvider({ url: lm.url, user: "blog", apiToken: "tok", listId: "1" }, createLogger({ logLevel: "silent", isProd: false }), fetch, { backoffMs: 1, retries: 1 });
  [t, noop] = await Promise.all([buildTestApp({ env: { RESEND_WEBHOOK_SECRET: SECRET }, deps: { newsletter, now: () => BASE } }), buildTestApp()]);
});
afterAll(async () => {
  await Promise.all([t.close(), noop.close(), lm.close()]);
});
beforeEach(async () => {
  lm.reset();
  await Promise.all([t.reset(), noop.reset()]);
});

describe("/me/subscription", () => {
  it("subscribe → status → unsubscribe → subscribe again, all in listmonk and without any e-mail", async () => {
    const { agent, email } = await signUpAndSignIn(t, { name: "Ada" });
    t.mailer.clear();
    expect((await agent.get(SUB).expect(200)).body.data).toEqual({ status: "not_subscribed" });
    expect((await agent.put(SUB).send({ subscribed: true }).expect(200)).body.data).toEqual({ status: "subscribed" });
    expect(lm.subscribers).toEqual([expect.objectContaining({ email, name: "Ada" })]);
    const status = await agent.get(SUB).expect(200);
    expect(status.body.data).toEqual({ status: "subscribed" });
    expect(status.headers["cache-control"]).toContain("no-store");
    expect((await agent.put(SUB).send({ subscribed: false }).expect(200)).body.data).toEqual({ status: "not_subscribed" });
    expect((await agent.get(SUB).expect(200)).body.data).toEqual({ status: "not_subscribed" });
    await agent.put(SUB).send({ subscribed: true }).expect(200);
    expect((await agent.get(SUB).expect(200)).body.data).toEqual({ status: "subscribed" });
    expect(t.mailer.outbox).toHaveLength(0);
  });

  it("needs an account with a verified address; the old public endpoints are gone", async () => {
    await anonAgent(t).get(SUB).expect(401);
    await anonAgent(t).put(SUB).send({ subscribed: true }).expect(401);
    await anonAgent(t).post("/api/newsletter/subscribe").send({ email: "a@example.com" }).expect(404);
    await anonAgent(t).post("/api/newsletter/unsubscribe").send({ token: "x".repeat(43) }).expect(404);
  });

  it("an unverified account cannot change or learn the subscription of its address", async () => {
    const { agent, user: u, email } = await signUpAndSignIn(t);
    await agent.put(SUB).send({ subscribed: true }).expect(200);
    await t.db.update(user).set({ emailVerified: false }).where(eq(user.id, u.id));
    await agent.put(SUB).send({ subscribed: false }).expect(403);
    expect((await agent.get(SUB).expect(200)).body.data).toEqual({ status: "not_subscribed" });
    await agent.delete("/api/me").expect(204);
    expect(lm.subscribers.map((s) => s.email)).toEqual([email]);
  });

  it("validates the body", async () => {
    const { agent } = await signUpAndSignIn(t);
    await agent.put(SUB).send({}).expect(400);
    await agent.put(SUB).send({ subscribed: "yes" }).expect(400);
  });

  it("a blocklisted address: status blocked, subscribing is a 409", async () => {
    const { agent, email } = await signUpAndSignIn(t);
    lm.subscribers.push({ id: 1, email, name: "x", status: "blocklisted", attribs: {}, lists: [] });
    expect((await agent.get(SUB).expect(200)).body.data).toEqual({ status: "blocked" });
    await agent.put(SUB).send({ subscribed: true }).expect(409);
  });

  it("listmonk down → 503 with a readable message; not configured → unavailable", async () => {
    const { agent } = await signUpAndSignIn(t);
    lm.failNext("GET /api/subscribers", 500, 10);
    const res = await agent.get(SUB).expect(503);
    expect(res.body.error.message).toMatch(/try again/i);
    expect(JSON.stringify(res.body)).not.toContain("listmonk");
    const other = await signUpAndSignIn(noop);
    expect((await other.agent.get(SUB).expect(200)).body.data).toEqual({ status: "unavailable" });
    await other.agent.put(SUB).send({ subscribed: true }).expect(503);
  });
});

describe("account deletion", () => {
  it("erases the subscriber", async () => {
    const { agent } = await signUpAndSignIn(t);
    await agent.put(SUB).send({ subscribed: true }).expect(200);
    await agent.delete("/api/me").expect(204);
    expect(lm.subscribers).toHaveLength(0);
  });

  it("deletes nothing when listmonk is down, so the reader can try again", async () => {
    const { agent } = await signUpAndSignIn(t);
    await agent.put(SUB).send({ subscribed: true }).expect(200);
    lm.failNext("GET /api/subscribers", 500, 2);
    await agent.delete("/api/me").expect(503);
    await agent.get("/api/me").expect(200);
    await agent.delete("/api/me").expect(204);
  });

  it("by an administrator: erases too, and succeeds when listmonk is down", async () => {
    const admin = await signUpAndSignIn(t, { role: "admin" });
    const [a, b] = [await signUpAndSignIn(t), await signUpAndSignIn(t)];
    for (const s of [a, b]) await s.agent.put(SUB).send({ subscribed: true }).expect(200);
    await admin.agent.delete(`/api/admin/users/${a.user.id}`).expect(204);
    expect(lm.subscribers.map((s) => s.email)).toEqual([b.email]);
    lm.failNext("GET /api/subscribers", 500, 10);
    await admin.agent.delete(`/api/admin/users/${b.user.id}`).expect(204);
  });
});

describe("POST /webhooks/resend", () => {
  const seconds = Math.floor(BASE.getTime() / 1000);
  const event = (type: string, bounce?: object, to: unknown = ["Gone@Example.com"]) => ({ type, created_at: "2024-11-22T23:41:12.126Z", data: { to, subject: "s", ...(bounce ? { bounce } : {}) } });
  const sign = (body: string, ts = seconds, secret = SECRET) =>
    `v1,${createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`msg_1.${ts}.${body}`).digest("base64")}`;
  const post = (payload: object, o: { ts?: number; signature?: string; body?: string } = {}) => {
    const body = JSON.stringify(payload, null, 1); // unusual spacing: the signature covers the raw bytes
    return request(t.app)
      .post("/api/webhooks/resend")
      .set({ "content-type": "application/json", "svix-id": "msg_1", "svix-timestamp": String(o.ts ?? seconds), "svix-signature": o.signature ?? sign(body, o.ts) })
      .send(o.body ?? body);
  };

  it("forwards bounces and complaints with listmonk's types", async () => {
    await post(event("email.bounced", { type: "Permanent", subType: "General" })).expect(200);
    await post(event("email.bounced", { type: "Transient", subType: "MailboxFull" })).expect(200);
    await post(event("email.suppressed")).expect(200);
    await post(event("email.complained")).expect(200);
    expect(lm.bounces.map((b) => b.type)).toEqual(["hard", "soft", "hard", "complaint"]);
    expect(lm.bounces[0]).toEqual({ email: "gone@example.com", type: "hard", source: "resend", created_at: "2024-11-22T23:41:12.126Z" });
  });

  it("acknowledges events that are none of listmonk's business", async () => {
    await post(event("email.delivered")).expect(200);
    await post({ type: "contact.created", data: {} }).expect(200);
    await post(event("email.complained", undefined, "not-an-address")).expect(200);
    expect(lm.bounces).toHaveLength(0);
  });

  it("rejects unsigned, tampered, stale and foreign requests", async () => {
    const e = event("email.complained");
    const good = JSON.stringify(e, null, 1);
    await request(t.app).post("/api/webhooks/resend").send(e).expect(401);
    await post(e, { body: good.replace("Gone", "Victim"), signature: sign(good) }).expect(401);
    await post(e, { ts: seconds - 3600 }).expect(401);
    await post(e, { ts: seconds + 3600 }).expect(401);
    await post(e, { signature: sign(good, seconds, `whsec_${Buffer.from("other").toString("base64")}`) }).expect(401);
    await request(noop.app).post("/api/webhooks/resend").send(e).expect(401); // no secret configured
    expect(lm.bounces).toHaveLength(0);
    // during a rotation Resend sends one signature per active secret
    await post(e, { signature: `v1,b2xk ${sign(good)}` }).expect(200);
  });

  it("asks for redelivery when listmonk is down, but not for a report it calls invalid", async () => {
    lm.failNext("POST /webhooks/bounce", 500, 1);
    await post(event("email.complained")).expect(503);
    await post(event("email.complained")).expect(200);
    lm.failNext("POST /webhooks/bounce", 400, 1);
    await post(event("email.complained")).expect(200);
  });
});
