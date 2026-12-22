import { expect, test } from "@playwright/test";

test("links that change only the address still switch the marketplace tab and view, and Back works", async ({ page }) => {
  await page.goto("/marketplace");
  const count = page.locator("[data-testid=result-count]:visible");
  await expect(count).toContainText("17 developments");

  const footer = page.locator("footer:visible");
  await footer.getByRole("link", { name: "Operators", exact: true }).first().click();
  await expect(page).toHaveURL(/tab=operators/);
  await expect(count).toContainText("operators");

  await footer.getByRole("link", { name: "Map", exact: true }).click();
  await expect(page).toHaveURL(/view=map/);
  await expect(page.getByRole("group", { name: /Map of \d+ fictional developments/ })).toBeVisible();
  await expect(count).toContainText("developments");

  await page.goBack();
  await expect(page).toHaveURL(/tab=operators/);
  await expect(count).toContainText("operators");
  await page.goBack();
  await expect(count).toContainText("17 developments");
});

test("the menu lights up Operators on the operators tab and on operator profiles", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1280) < 1024, "The desktop menu is checked on desktop only.");
  const nav = page.locator("header:visible");
  await page.goto("/marketplace");
  await expect(nav.getByRole("link", { name: "Marketplace", exact: true })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Operators", exact: true }).click();
  await expect(page.locator("[data-testid=result-count]:visible")).toContainText("operators");
  await expect(nav.getByRole("link", { name: "Operators", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Marketplace", exact: true })).not.toHaveAttribute("aria-current", "page");
  await page.goto("/marketplace/developments/sneinton-seven-bed-hmo");
  await expect(page.locator("header:visible").getByRole("link", { name: "Marketplace", exact: true })).toHaveAttribute("aria-current", "page");
  await page.goto("/marketplace/operators/fernhollow");
  await expect(page.locator("header:visible").getByRole("link", { name: "Operators", exact: true })).toHaveAttribute("aria-current", "page");
});

test("opening the marketplace does not rewrite its own address, which cancelled menu links pressed early", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { rewrites: string[] };
    w.rewrites = [];
    const original = history.replaceState;
    // The page's own call passes no state; Next.js always passes one.
    history.replaceState = function (state, title, url) {
      if (state === null) w.rewrites.push(String(url));
      return original.call(this, state, title, url);
    };
  });
  await page.goto("/marketplace?tab=operators", { waitUntil: "networkidle" });
  await expect(page.locator("[data-testid=result-count]:visible")).toContainText("operators");
  expect(await page.evaluate(() => (window as unknown as { rewrites: string[] }).rewrites)).toEqual([]);
});
