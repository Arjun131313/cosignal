import { expect, test, type Page } from "@playwright/test";

// Meeting the people: the homepage profile, operator pages, shortlists and the phone bar.

async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}
const main = (page: Page) => page.locator("main:visible");
const phone = (page: Page) => (page.viewportSize()?.width ?? 1280) < 1024;

test("the homepage introduces an operator, problems included, and lets you meet another", async ({ page }) => {
  await open(page, "/");
  const show = page.getByTestId("operator-showcase");
  await expect(show).toContainText("Demonstration profile");
  await expect(show).toContainText("16 of 18 loans repaid on time");
  await expect(show).toContainText("2 late repayments");
  await expect(show.getByTestId("repayment-strip").locator('[data-outcome="late"]')).toHaveCount(2);
  await show.getByRole("button", { name: /Fiona McAllister/ }).click();
  await expect(show).toContainText("1 default on record");
  await expect(show.getByTestId("repayment-strip").locator('[data-outcome="default"]')).toHaveCount(1);
  await show.getByRole("link", { name: "View profile" }).click();
  await expect(page).toHaveURL(/operators\/gorsedene$/);
});

test("the homepage search opens the marketplace with what was typed", async ({ page }) => {
  await open(page, "/");
  const search = page.getByRole("search", { name: "Search the marketplace" });
  await search.getByRole("combobox", { name: "Where or who" }).fill("Leeds");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=Leeds/);
  await expect(page.locator("[data-testid=result-count]:visible")).toHaveText("1 operator");
});

test("quick categories are ordinary filters", async ({ page }) => {
  await open(page, "/marketplace");
  const count = page.getByTestId("result-count");
  await page.getByRole("button", { name: "Experienced operators" }).click();
  await expect(page).toHaveURL(/minYears=10/);
  await expect(count).not.toContainText("11 operators");
  await page.getByRole("button", { name: "Residential developments" }).click();
  await expect(count).toContainText("developments");
  await page.getByRole("button", { name: "Matching my preferences" }).click();
  await expect(page.getByRole("button", { name: "Matching my preferences" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: "Set your own preferences" })).toBeVisible();
});

test("an operator page puts problems straight under the headline figures", async ({ page }) => {
  await open(page, "/marketplace/operators/harbourline");
  const box = main(page).getByTestId("exceptions");
  await expect(box).toContainText("2 late repayments");
  await expect(box).toContainText("1 registered charge not shown");
  const figures = (await main(page).getByRole("region", { name: "Key figures" }).boundingBox())!;
  const problems = (await box.boundingBox())!;
  expect(problems.y - (figures.y + figures.height)).toBeLessThan(60);
  // A failed check is never folded away, on any screen.
  await expect(main(page).locator("#checks").getByText("Needs attention")).toBeVisible();
});

test("asking for an introduction stays in reach all the way down, and sends nothing", async ({ page }) => {
  await open(page, "/marketplace/operators/harbourline");
  const ask = page.getByRole("button", { name: "Request an introduction" });
  await expect(ask).toHaveCount(1);
  await expect(ask).toBeInViewport();
  await page.locator("#checks").scrollIntoViewIfNeeded();
  await expect(ask).toBeInViewport();
  await ask.click();
  await expect(page.getByRole("dialog")).toContainText("Nothing has been sent and nobody has been contacted.");
});

test("detail folds on a phone and opens when pressed", async ({ page }) => {
  await open(page, "/marketplace/operators/harbourline");
  const passed = main(page).locator("#checks").getByText("Insolvency and disqualification");
  if ((page.viewportSize()?.width ?? 1280) >= 768) return expect(passed).toBeVisible();
  await expect(passed).toBeHidden();
  await main(page).getByRole("button", { name: /Show the \d+ checks that passed/ }).click();
  await expect(passed).toBeVisible();
});

test("the bar at the bottom of a phone leads round the marketplace and counts the shortlist", async ({ page }) => {
  await open(page, "/marketplace");
  const bar = page.getByRole("navigation", { name: "Marketplace" });
  if (!phone(page)) return expect(bar).toBeHidden();
  await expect(bar.getByRole("link", { name: "Operators" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: /^Save Larchmere/ }).click();
  await expect(bar.getByRole("link", { name: /Shortlist/ })).toContainText("1");
  await bar.getByRole("link", { name: "Developments" }).click();
  await expect(page.locator("[data-testid=result-count]:visible")).toContainText("17 developments");
  await expect(bar.getByRole("link", { name: "Developments" })).toHaveAttribute("aria-current", "page");
  // Nothing is hidden behind the bar at the end of the page.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = (await page.getByText("Property photographs are from Unsplash").last().boundingBox())!;
  expect(last.y + last.height).toBeLessThan((await bar.boundingBox())!.y);
});

test("the comparison tray shows who is in it and lets them go", async ({ page }) => {
  await open(page, "/marketplace");
  await page.getByRole("button", { name: /Compare Larchmere/ }).click();
  await page.getByRole("button", { name: /Compare Harbourline/ }).click();
  const tray = page.getByRole("region", { name: "Comparison" });
  await tray.getByRole("button", { name: /Remove Larchmere/ }).click();
  await tray.getByRole("link", { name: "Compare" }).click();
  await expect(main(page).getByRole("columnheader", { name: /Harbourline/ })).toBeVisible();
  await expect(main(page).getByRole("columnheader", { name: /Larchmere/ })).toHaveCount(0);
});

test("saved operators can be sorted into named shortlists that survive a reload", async ({ page }) => {
  await open(page, "/marketplace");
  await page.getByRole("button", { name: /^Save Larchmere/ }).click();
  await page.getByRole("button", { name: /^Save Harbourline/ }).click();
  await open(page, "/marketplace/saved");
  await page.getByLabel("New shortlist").fill("To call");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByLabel("Shortlist for Larchmere Living Ltd").selectOption("To call");
  await page.reload();
  await page.getByRole("button", { name: "To call 1" }).click();
  await expect(main(page).getByRole("heading", { name: /Saved operators/ })).toContainText("1");
  await page.getByRole("button", { name: /Remove the shortlist/ }).click();
  await expect(main(page).getByRole("heading", { name: /Saved operators/ })).toContainText("2");
});

test("the map sits beside the list, and choosing a pin marks its result", async ({ page }) => {
  await open(page, "/marketplace?tab=developments&view=map");
  await page.getByRole("button", { name: /^Seven-bed HMO conversion, Nottingham/ }).focus();
  const row = page.getByRole("region", { name: "Results" }).getByRole("listitem").filter({ hasText: "Seven-bed HMO conversion" });
  await expect(row).toHaveClass(/border-teal-600/);
});

test("filters fill a phone screen, say how many results they leave, and close with Escape", async ({ page }) => {
  await open(page, "/marketplace");
  test.skip(!phone(page), "Large screens show the filters beside the results.");
  await page.getByRole("button", { name: /^Filters/ }).click();
  const filters = page.getByRole("complementary", { name: "Filters" });
  expect((await filters.boundingBox())!.width).toBe(page.viewportSize()!.width);
  await filters.getByRole("button", { name: "HMO", exact: true }).click();
  await expect(filters.getByRole("button", { name: /^Show \d+ operators?$/ })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(filters).toBeHidden();
  await expect(page.getByRole("button", { name: "Filters (1)" })).toBeFocused();
});
