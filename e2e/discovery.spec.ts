import { expect, test, type Page } from "@playwright/test";
import { view } from "./helpers";

// Phase 2: finding, saving, matching and comparing. All kept in this browser.

async function open(page: Page, path: string, clear = false) {
  await page.goto(path);
  if (clear) {
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  }
  await page.waitForLoadState("networkidle");
}

const main = (page: Page) => page.locator("main:visible");

test("filters show as chips, and nothing is loosened without being asked", async ({ page }) => {
  await open(page, "/marketplace?strategies=HMO&maxMinimum=1", true);
  const count = main(page).getByTestId("result-count");
  await expect(count).toContainText("0 developments");
  const chips = main(page).getByRole("list", { name: "Filters in use" });
  await expect(chips).toContainText("HMO");
  await expect(chips).toContainText("Takes loans of £1");
  // The suggestion says how many it would bring, and only acts when pressed.
  await main(page).getByRole("button", { name: /Takes loans of £1.*3/ }).last().click();
  await expect(count).toContainText("3 developments");
  await expect(page).not.toHaveURL(/maxMinimum/);
  await chips.getByRole("button", { name: "Remove filter: HMO" }).click();
  await expect(count).toContainText("17 developments");
});

test("a search can be saved, reopened and removed, and Back keeps the filters", async ({ page }) => {
  await open(page, "/marketplace?tab=developments&strategies=HMO", true);
  await main(page).getByRole("button", { name: "Save this search" }).click();
  await main(page).locator('a[href="/marketplace/developments/sneinton-seven-bed-hmo"]').first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Seven-bed HMO conversion" })).toBeVisible();
  await page.goBack();
  await expect(main(page).getByTestId("result-count")).toContainText("3 developments");

  await open(page, "/marketplace/saved");
  await expect(main(page)).toContainText("3 developments now");
  // The page just opened is under recently viewed.
  await expect(main(page).getByRole("region", { name: "Recently viewed" })).toContainText("Seven-bed HMO conversion");
  await main(page).getByRole("link", { name: /^HMO/ }).click();
  await expect(page).toHaveURL(/strategies=HMO/);
  await open(page, "/marketplace/saved");
  await main(page).getByRole("button", { name: "Remove search: HMO" }).click();
  await expect(main(page)).toContainText("Choose some filters");
});

test("an investor changes what they want and every match says what it does not meet", async ({ page }) => {
  await open(page, "/demo/investor", true);
  await view(page, "discover");
  const panel = page.locator("#discover:visible");
  const partial = panel.getByTestId("match-partial");
  const before = await partial.count();
  expect(before).toBeGreaterThan(0);
  for (const text of await partial.allInnerTexts()) expect(text).toContain("Not a full match.");

  await panel.getByRole("button", { name: "Change what you want" }).click();
  await panel.getByLabel("Shortest, in months").fill("30");
  await panel.getByRole("button", { name: "Save and show matches" }).click();
  await expect(panel.getByRole("alert")).toContainText("longer than the longest");
  await panel.getByLabel("Shortest, in months").fill("9");
  await panel.getByLabel("How much strategy matters").selectOption("must");
  await panel.getByRole("button", { name: "Save and show matches" }).click();
  await expect(partial).toHaveCount(0);

  // It is remembered, and can be put back.
  await open(page, "/demo/investor");
  await view(page, "discover");
  await expect(partial).toHaveCount(0);
  await panel.getByRole("button", { name: "Change what you want" }).click();
  await panel.getByRole("button", { name: "Go back to Sam’s own" }).click();
  await expect(partial).toHaveCount(before);
});

test("two developments can be compared from a shared link without touching the reader's own list", async ({ page }) => {
  await open(page, "/marketplace/compare?show=developments&ids=sneinton-seven-bed-hmo,selly-oak-six-bed-hmo", true);
  await expect(main(page).getByRole("columnheader", { name: /Seven-bed HMO/ })).toBeVisible();
  await expect(main(page).getByRole("columnheader", { name: /Six-bed professional HMO/ })).toBeVisible();
  const rows = main(page).getByRole("rowheader");
  const all = await rows.count();
  await main(page).getByLabel("Show only what differs").check();
  expect(await rows.count()).toBeLessThan(all);
  await expect(main(page).getByText("This comparison came from a link")).toBeVisible();
  await open(page, "/marketplace/compare?show=developments");
  await expect(main(page).getByRole("columnheader", { name: /Seven-bed HMO/ })).toHaveCount(0);
});

test("the on-time figure opens into the loans behind it, without naming an investor", async ({ page }) => {
  await open(page, "/marketplace/operators/fernhollow");
  const box = main(page).getByTestId("loan-breakdown");
  await expect(box.getByRole("button", { name: /Reached their due date 14/ })).toHaveAttribute("aria-pressed", "true");
  await expect(box.locator("tbody tr").first()).toContainText("Repaid late");
  await box.getByRole("button", { name: "Show all 14" }).click();
  await expect(box.locator("tbody tr")).toHaveCount(14);
  await box.getByRole("button", { name: /Repaid late 1/ }).click();
  await expect(box.locator("tbody tr")).toHaveCount(1);
  await expect(box).not.toContainText(/INV-/);
});
