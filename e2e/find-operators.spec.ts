import { expect, test, type Page } from "@playwright/test";

const count = (page: Page) => page.getByTestId("result-count");
const box = (page: Page) => page.getByRole("combobox", { name: /Search by town/ });

test("the search suggests as you type and works from the keyboard", async ({ page }) => {
  await page.goto("/marketplace");
  await box(page).fill("nott");
  const list = page.getByRole("listbox", { name: "Search suggestions" });
  await expect(list.getByRole("option", { name: /^Nottingham/ })).toBeVisible();
  await box(page).press("ArrowDown");
  await expect(list.getByRole("option", { selected: true })).toHaveCount(1);
  await box(page).press("Escape");
  await expect(list).toBeHidden();
  await expect(box(page)).toHaveValue("nott");

  await box(page).fill("buy to l");
  await list.getByRole("option", { name: /^Buy-to-let/ }).click();
  await expect(page).toHaveURL(/strategies=Buy-to-let/);
  await expect(box(page)).toHaveValue("");

  // What was typed is offered again, in this browser only, until it is cleared.
  await box(page).click();
  await expect(list.getByRole("option", { name: "buy to l", exact: true })).toBeVisible();
  await list.getByRole("option", { name: "Clear recent searches" }).click();
  await expect(list.getByRole("option", { name: "buy to l", exact: true })).toHaveCount(0);
});

test("several words, a plural and a typing mistake still find the right people", async ({ page }) => {
  await page.goto("/marketplace?q=nottingham+hmos");
  await expect(page.locator("main article")).toHaveCount(1);
  await expect(page.locator("main article")).toContainText("Fernhollow");
  await page.goto("/marketplace?q=notingham");
  await expect(page.getByTestId("spelling")).toContainText("results for nottingham");
  await expect(page.locator("main article")).toHaveCount(1);
});

test("each filter says how many it leaves, and the number is right", async ({ page, isMobile }) => {
  await page.goto("/marketplace");
  if (isMobile) await page.getByRole("button", { name: /^Filters/ }).click();
  const hmo = page.getByRole("complementary", { name: "Filters" }).getByRole("button", { name: "HMO", exact: true });
  const n = Number((await hmo.innerText()).match(/\d+/)![0]);
  expect(n).toBeGreaterThan(0);
  await hmo.click();
  if (isMobile) await page.getByRole("button", { name: "Close filters" }).click();
  await expect(page.locator("main article")).toHaveCount(n);
  await expect(count(page).first()).toContainText(String(n));
});

test("the Browse menu opens every way in, and closes again", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones use the menu button and the bar at the bottom");
  await page.goto("/pricing");
  const button = page.getByRole("button", { name: /Browse by kind/ });
  await button.click();
  const link = page.getByRole("link", { name: /^New build/ }).first();
  await expect(link).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(link).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await link.click();
  await expect(page).toHaveURL(/strategies=New(\+|%20)build/);
  await expect(link).toBeHidden();
});

test("photos on a card can be flicked through without opening it", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones swipe");
  await page.goto("/marketplace?tab=developments");
  const card = page.locator("main article").first();
  await expect(card.locator("img[src*='photos/']")).toHaveCount(1);
  await card.hover();
  await card.getByRole("button", { name: /^Next photo/ }).click();
  await expect(card.locator("img[src*='photos/']").nth(1)).toBeVisible();
  await expect(page).toHaveURL(/tab=developments/);
});

test("a profile asks about the project chosen, sorts reviews and never hides a low one by default", async ({ page, isMobile }) => {
  await page.goto("/marketplace/operators/fernhollow");
  const reviews = page.locator("#reviews");
  await reviews.getByLabel("Order").selectOption("lowest");
  await expect(reviews.locator("li").filter({ hasText: "Loan confirmed by both sides" })).toHaveCount(5);
  await reviews.getByRole("group", { name: "Show reviews by rating" }).getByRole("button", { name: /^5 stars/ }).click();
  await expect(reviews.getByText(/^Showing \d of 5 reviews\.$/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Operators doing similar work" })).toBeVisible();
  if (isMobile) return;
  await page.goto("/marketplace/operators/larchmere");
  await page.getByRole("radio", { name: /twelve/i }).check();
  await page.getByRole("button", { name: "Request an introduction" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Try it in the simulation" })).toHaveAttribute("href", /greenwich-twelve-apartments/);
});

test("the introductions inbox lists, searches and shows whose turn it is", async ({ page }) => {
  await page.goto("/demo/introductions?start=sneinton-seven-bed-hmo");
  const note = page.getByLabel("Your note to the operator");
  await page.getByRole("button", { name: "Who would be repaid before me?" }).click();
  await expect(note).toHaveValue(/Who would be repaid before me\?$/);
  await page.getByRole("button", { name: "Send the request (simulated)" }).click();
  await expect(page.getByTestId("intro-status")).toHaveText("Waiting for an answer");
  await page.getByRole("button", { name: "Operator of the listing" }).click();
  await page.goto("/demo/introductions");
  const list = page.getByRole("navigation", { name: "Introductions", exact: true });
  await expect(list.getByRole("link")).toHaveCount(2);
  await expect(list.getByText("Your turn", { exact: true }).first()).toBeVisible();
  await list.getByLabel("Search your introductions").fill("repaid before");
  await expect(list.getByRole("link")).toHaveCount(1);
  await list.getByRole("link").click();
  await expect(page.locator("#h-room")).toContainText("Seven-bed");
});
