import { account, eq, user } from "@blog/db";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { findLink } from "../src/services/mailer";
import { anonAgent, buildTestApp, createUser, type TestApp } from "./helpers";

let t: TestApp;
beforeAll(async () => {
  t = await buildTestApp({
    env: {
      DISCORD_CLIENT_ID: "id",
      DISCORD_CLIENT_SECRET: "secret",
      LINKEDIN_CLIENT_ID: "id",
      LINKEDIN_CLIENT_SECRET: "secret",
    },
  });
});
afterAll(() => t.close());
beforeEach(() => t.reset());
afterEach(() => vi.unstubAllGlobals());

const EMAIL = "social@example.com";
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

/** Run the whole redirect flow against a fake provider; returns where the browser ends up. */
async function socialSignIn(provider: "discord" | "linkedin", verified: boolean) {
  vi.stubGlobal("fetch", async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    if (/oauth2\/token|accessToken/.test(url)) return json({ access_token: "a", token_type: "Bearer", expires_in: 3600 });
    if (url.includes("discord.com/api/users/"))
      return json({ id: "175928847299117063", username: "soc", global_name: "Soc", avatar: null, discriminator: "0", email: EMAIL, verified });
    if (url.includes("linkedin.com/v2/userinfo")) return json({ sub: "li-1", name: "Soc", email: EMAIL, email_verified: verified });
    throw new Error(`unexpected fetch ${url}`);
  });
  const agent = anonAgent(t);
  const start = await agent
    .post("/api/auth/sign-in/social")
    .send({ provider, callbackURL: "/auth/complete?next=%2F", errorCallbackURL: "/login?next=%2F" })
    .expect(200);
  const authorize = new URL(start.body.url);
  expect(authorize.searchParams.get("redirect_uri")).toBe(`http://localhost:3000/api/auth/callback/${provider}`);
  const done = await agent.get(`/api/auth/callback/${provider}`).query({ code: "c", state: authorize.searchParams.get("state")! }).expect(302);
  return { agent, location: done.headers.location as string };
}

describe("social sign-in", () => {
  it.each(["discord", "linkedin"] as const)("%s: a verified email gets a session", async (provider) => {
    const { agent, location } = await socialSignIn(provider, true);
    expect(location).toBe("/auth/complete?next=%2F");
    const me = await agent.get("/api/me").expect(200);
    expect(me.body.data).toMatchObject({ email: EMAIL, name: "Soc", role: "reader", emailVerified: true });
  });

  it("an unverified provider email gets a verification mail instead of a session", async () => {
    const { agent, location } = await socialSignIn("discord", false);
    expect(location).toBe("/login?next=%2F&error=email_not_verified");
    await agent.get("/api/me").expect(401);

    const link = new URL(findLink(t.mailer.last(EMAIL)!, /verify-email/)!);
    await agent.get(`${link.pathname}${link.search}`).expect(302);
    await agent.get("/api/me").expect(200);
  });

  it("joins an existing account only when both sides have verified the email", async () => {
    const u = await createUser(t, { email: EMAIL, verified: false });
    expect((await socialSignIn("discord", true)).location).toContain("error=account_not_linked");

    await t.db.update(user).set({ emailVerified: true }).where(eq(user.id, u.id));
    expect((await socialSignIn("discord", false)).location).toContain("error=account_not_linked");

    const { agent } = await socialSignIn("discord", true);
    expect((await agent.get("/api/me").expect(200)).body.data.id).toBe(u.id);
    expect(await t.db.select().from(account).where(eq(account.userId, u.id))).toHaveLength(2);
  });

  it("refuses a banned user", async () => {
    await createUser(t, { email: EMAIL, banned: true });
    const { agent, location } = await socialSignIn("discord", true);
    expect(location).toContain("error=USER_BANNED");
    await agent.get("/api/me").expect(401);
  });
});
