import type { Page } from "@playwright/test";
import { expect, test, BASE } from "./helpers";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const EDITABLE = ".editor-shell [contenteditable='true']";

async function openEditor(page: Page) {
  await page.route("https://images.test/**", (route) =>
    route.request().url().endsWith("/ok.png") ? route.fulfill({ contentType: "image/png", body: PNG }) : route.fulfill({ status: 404, body: "" }),
  );
  await page.goto(`${BASE}/posts/new`);
  const editable = page.locator(EDITABLE).first();
  await expect(editable).toBeVisible({ timeout: 20_000 });
  await editable.click();
  await page.keyboard.type("Hello ");
}

async function insertImage(page: Page, url: string) {
  await page.locator(".editor-shell .toolbar").getByText("Insert", { exact: true }).click();
  await page.locator(".dropdown").getByText("Image", { exact: true }).click();
  await expect(page.locator("[data-test-id=image-modal-option-sample]")).toBeHidden();
  await page.locator("[data-test-id=image-modal-option-url]").click();
  await page.locator("[data-test-id=image-modal-url-input]").fill(url);
  await page.locator("[data-test-id=image-modal-confirm-btn]").click();
}

test("an image can be added by URL after the app's files have been replaced by a deployment", async ({ page }) => {
  await openEditor(page);
  await page.route("**/_next/static/{chunks,css}/**", (route) => route.fulfill({ status: 404, body: "" }));
  await insertImage(page, "https://images.test/ok.png");
  await expect(page.locator(`${EDITABLE} img`)).toHaveAttribute("src", "https://images.test/ok.png");
  await expect(page.locator(EDITABLE).first()).toContainText("Hello");
});

test("an image that cannot be loaded shows the placeholder picture", async ({ page }) => {
  await openEditor(page);
  await insertImage(page, "https://images.test/missing.png");
  const placeholder = page.locator(`${EDITABLE} img`);
  await expect(placeholder).toHaveAttribute("alt", "Broken image");
  await expect.poll(() => placeholder.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});
