import { expect, test } from "@playwright/test";
import { view } from "./helpers";

test("the homepage example counts a step only when the visitor agrees too", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const step = page.getByTestId("try-step");
  await expect(step.getByRole("status")).toHaveText("Only the operator has confirmed. It does not count yet.");
  await step.getByRole("button", { name: "Yes, I agree" }).click();
  await expect(step.getByRole("status")).toHaveText("Confirmed by both sides. Now it counts.");
  await step.getByRole("button", { name: "Start again" }).click();
  await expect(step.getByRole("status")).toHaveText("Only the operator has confirmed. It does not count yet.");
});

test("quick search finds an operator from the keyboard", async ({ page }) => {
  await page.goto("/pricing");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Control+k");
  const box = page.getByRole("combobox", { name: "Search pages, operators and developments" });
  await box.fill("fernhollow");
  await expect(page.getByRole("option").first()).toContainText("Fernhollow");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/marketplace\/operators\/fernhollow$/);
});

test("a dashboard shows one view at a time, and Back returns to the last one", async ({ page }) => {
  await page.goto("/demo/investor");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("[data-view]:visible")).toHaveCount(1);
  await view(page, "reviews");
  await expect(page.locator("[data-view]:visible")).toHaveCount(1);
  await expect(page.locator('nav a[href="#reviews"]')).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(page.locator('[data-view="overview"]')).toBeVisible();
});

test("a missing page keeps the header, the demonstration banner and a way back", async ({ page }) => {
  const res = await page.goto("/nope");
  expect(res?.status()).toBe(404);
  await expect(page).toHaveTitle(/Page not found/);
  await expect(page.getByTestId("demo-banner")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.locator("main").getByRole("link").first()).toBeVisible();
});
