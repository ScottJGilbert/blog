import { expect, test } from "@playwright/test";
import { READER, signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

test.describe("newsletter", () => {
  test("visitors are sent to sign in, without an email field", async ({ page }) => {
    await page.goto("/");
    for (const card of [page.locator("#newsletter"), page.getByRole("contentinfo")]) {
      await expect(card.getByRole("link", { name: "Sign in to subscribe" })).toHaveAttribute("href", /^\/login\?next=%2Faccount/);
      await expect(card.getByRole("textbox")).toHaveCount(0);
    }
  });

  test("signed-in readers subscribe with one click and are then told that they are subscribed", async ({ page }) => {
    await signIn(page, READER.email, READER.password);
    const { data } = (await (await page.request.get("/api/me/subscription")).json()) as { data: { status: string } };
    test.skip(data.status === "unavailable", "needs an API connected to Listmonk");
    const set = (subscribed: boolean) => page.request.put("/api/me/subscription", { data: { subscribed }, headers: { origin: new URL(page.url()).origin } });
    await set(false);

    await page.goto("/");
    const home = page.locator("#newsletter");
    const footer = page.getByRole("contentinfo");
    await home.scrollIntoViewIfNeeded(); // the status is only looked up once a card is on screen
    await home.getByRole("button", { name: "Subscribe" }).click();
    await expect(home.getByRole("heading", { name: "You’re subscribed" })).toBeVisible();
    // the footer shares the state
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.getByRole("heading", { name: "You’re subscribed" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Subscribe" })).toHaveCount(0);

    await page.reload();
    await home.scrollIntoViewIfNeeded();
    await home.getByRole("link", { name: "Manage your subscription" }).click();
    await expect(page).toHaveURL(/\/account#newsletter-title$/);
    const panel = page.getByRole("region", { name: "Newsletter", exact: true });
    await panel.getByRole("button", { name: "Unsubscribe" }).click();
    await expect(panel.getByRole("button", { name: "Subscribe", exact: true })).toBeVisible();
    await expect(panel.getByText("You’ve been unsubscribed.")).toBeVisible();
  });

  test("says so when the newsletter service does not answer", async ({ page }) => {
    await page.route("**/api/me/subscription", (route) => route.fulfill({ status: 503, json: { error: { code: "unavailable", message: "x" } } }));
    await signIn(page, READER.email, READER.password);
    await page.goto("/");
    await page.locator("#newsletter").scrollIntoViewIfNeeded();
    await expect(page.locator("#newsletter").getByText(/isn’t answering right now/)).toBeVisible();
    await expect(page.locator("#newsletter").getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
