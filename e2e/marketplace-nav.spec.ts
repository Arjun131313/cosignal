import { expect, test } from "@playwright/test";

test("links that change only the address still switch the marketplace tab and view, and Back works", async ({ page }) => {
  await page.goto("/marketplace");
  const count = page.locator("[data-testid=result-count]:visible");
  await expect(count).toContainText("11 operators");

  const jump = async (words: string, to: RegExp) => {
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: "Search pages, operators and developments" }).fill(words);
    await page.getByRole("option", { name: to }).first().click();
  };
  await page.waitForLoadState("networkidle");
  await jump("every project", /^Developments/);
  await expect(page).toHaveURL(/tab=developments/);
  await expect(count).toContainText("17 developments");

  await jump("map", /^Map/);
  await expect(page).toHaveURL(/view=map/);
  await expect(page.getByRole("group", { name: /Map of \d+ fictional developments/ })).toBeVisible();
  await expect(count).toContainText("developments");

  await page.goBack();
  await expect(page).not.toHaveURL(/view=map/);
  await expect(count).toContainText("17 developments");
  await page.goBack();
  await expect(count).toContainText("11 operators");
});

test("the menu lights up Marketplace on everything inside it", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1280) < 1024, "The desktop menu is checked on desktop only.");
  for (const path of ["/marketplace", "/marketplace?tab=developments", "/marketplace/developments/sneinton-seven-bed-hmo", "/marketplace/operators/fernhollow"]) {
    await page.goto(path);
    await expect(page.locator("header:visible").getByRole("link", { name: "Marketplace", exact: true })).toHaveAttribute("aria-current", "page");
  }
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
  await page.goto("/marketplace", { waitUntil: "networkidle" });
  await expect(page.locator("[data-testid=result-count]:visible")).toContainText("operators");
  expect(await page.evaluate(() => (window as unknown as { rewrites: string[] }).rewrites)).toEqual([]);
});
