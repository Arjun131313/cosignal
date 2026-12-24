import { expect, test, type Page } from "@playwright/test";
import { view } from "./helpers";

// Phase 7: the two demonstration dashboards act on the same records, with no disabled buttons.

async function open(page: Page, path: string, clear = false) {
  await page.goto(path);
  if (clear) {
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  }
  // Clicks before React hydrates are lost, so wait for the page to settle.
  await page.waitForLoadState("networkidle");
}

const alert = (page: Page, text: RegExp | string) => page.locator("p[role=alert]:visible", { hasText: text });

async function noDisabledButtons(page: Page) {
  expect(await page.locator("button:visible[disabled]").count()).toBe(0);
}

test("an operator update reaches the investor, who queries it and confirms the milestone the operator sees", async ({ page }) => {
  await open(page, "/demo/operator", true);
  await view(page, "updates");
  const updates = page.locator("#updates");

  // Publishing with nothing filled in explains what is missing instead of doing nothing.
  await updates.getByRole("button", { name: "Publish the update" }).click();
  await expect(alert(page, "how complete")).toBeVisible();
  await updates.getByLabel("Complete now (%)").fill("40");
  await updates.getByLabel("What happened this month").fill("Kitchens fitted in four of the seven rooms.");
  await updates.getByRole("button", { name: "Publish the update" }).click();
  await expect(alert(page, "cannot go backwards")).toBeVisible();
  await updates.getByLabel("Complete now (%)").fill("58");
  await updates.getByRole("button", { name: "Publish the update" }).click();
  await expect(updates.getByTestId("published-update")).toContainText("58% complete");
  await expect(updates.getByTestId("published-update")).toContainText("Not read by the investor yet");
  await noDisabledButtons(page);

  await open(page, "/demo/investor");
  const feed = page.locator("#updates");
  await expect(feed.getByTestId("investor-update")).toContainText("Kitchens fitted in four of the seven rooms.");
  await feed.getByRole("button", { name: "Ask a question about this update" }).click();
  await feed.getByLabel("Your question").fill("When is the fire safety sign-off booked?");
  await feed.getByRole("button", { name: "Send the question" }).click();
  await expect(feed).toContainText("You asked");

  // The waiting milestone on the Sneinton loan.
  await expect(page.locator("#overview")).toContainText("Waiting for you2");
  const loan = page.getByTestId("loan-L-1042");
  await expect(page.getByTestId("activity-answer")).toHaveText("You have not answered yet.");
  await loan.getByRole("button", { name: "Confirm “Works started”" }).click();
  // The old entry stays as history, and nothing still asks for the answer just given.
  await expect(page.getByTestId("activity-answer")).toContainText("You confirmed it too");
  await expect(page.locator("#updates")).not.toContainText("Your confirmation is needed");
  await expect(loan).toContainText("4 of 6 confirmed by both");
  await expect(page.locator("#overview")).toContainText("Waiting for you1");
  await noDisabledButtons(page);

  await open(page, "/demo/operator");
  await expect(page.getByTestId("milestone-notice")).toContainText("now confirmed by both sides");
  await expect(page.locator("#updates")).toContainText("An investor asked");
  await view(page, "updates");
  await page.locator("#updates").getByRole("button", { name: "Add a correction" }).click();
  await page.locator("#updates").getByLabel("Correction").fill("Three rooms, not four: one worktop was damaged.");
  await page.locator("#updates").getByRole("button", { name: "Add the correction" }).click();
  await expect(page.getByTestId("published-update")).toContainText("Correction");
  await expect(page.getByTestId("published-update")).toContainText("Kitchens fitted in four of the seven rooms.");
});

test("a disputed milestone stays on both records", async ({ page }) => {
  await open(page, "/demo/investor", true);
  const loan = page.getByTestId("loan-L-1042");
  await loan.getByRole("button", { name: "Dispute it" }).click();
  await loan.getByRole("button", { name: "Record the dispute" }).click();
  await expect(alert(page, "at least 10 characters")).toBeVisible();
  await loan.getByLabel("What does not match?").fill("No builders on site when I visited on 15 December.");
  await loan.getByRole("button", { name: "Record the dispute" }).click();
  await expect(loan).toContainText("This stays on the record");
  await expect(loan.getByRole("button", { name: /Confirm/ })).toHaveCount(0);

  await open(page, "/demo/operator");
  await expect(page.getByTestId("milestone-notice")).toContainText("disputed");
  await expect(page.getByTestId("milestone-notice")).toContainText("No builders on site");
});

test("an investor reviews a repaid loan, the operator replies once, and enquiries are answered", async ({ page }) => {
  await open(page, "/demo/investor", true);
  await view(page, "reviews");
  const reviews = page.locator("#reviews");
  await expect(reviews).toContainText("2 repaid loans are waiting for your review");
  await reviews.getByLabel("Loan", { exact: true }).selectOption({ label: "Fernhollow Homes Ltd: Five-bed HMO near the university" });
  await reviews.getByRole("button", { name: "Publish the review" }).click();
  await expect(alert(page, "rating")).toBeVisible();
  await reviews.locator("label").filter({ hasText: "4 stars" }).click();
  await expect(reviews.getByRole("radio", { name: "4 stars" })).toBeChecked();
  await reviews.getByLabel("How did the loan go?").fill("Clear monthly updates and the capital came back on the agreed day.");
  await reviews.getByRole("button", { name: "Publish the review" }).click();
  await expect(reviews.getByTestId("written-review")).toContainText("cannot be edited or deleted");
  await expect(reviews).toContainText("1 repaid loan is waiting");

  await open(page, "/demo/operator");
  await view(page, "reviews");
  const theirs = page.getByTestId("operator-review").filter({ hasText: "came back on the agreed day" });
  await theirs.getByRole("button", { name: "Reply to this review" }).click();
  await theirs.getByLabel("Your public reply").fill("Thank you, it was a pleasure working together.");
  await theirs.getByRole("button", { name: "Publish the reply" }).click();
  await expect(theirs).toContainText("Your reply: Thank you");
  await expect(theirs.getByRole("button", { name: "Reply to this review" })).toHaveCount(0);

  // Enquiries: reply, decline, and invite into the simulated introduction.
  await expect(page.locator("#overview")).toContainText("Open enquiries3");
  await view(page, "enquiries");
  const first = page.getByTestId("enquiry-ENQ-3");
  await expect(first.getByRole("link", { name: "Seven-bed HMO conversion, Nottingham" })).toBeVisible();
  await first.getByRole("button", { name: "Reply" }).click();
  await first.getByLabel("Your reply").fill("The licence application went in on 1 December.");
  await first.getByRole("button", { name: "Send the reply" }).click();
  await expect(first).toContainText("You replied");
  await page.getByTestId("enquiry-ENQ-2").getByRole("button", { name: "Decline politely" }).click();
  await expect(page.locator("#overview")).toContainText("Open enquiries1");
  for (const card of await page.locator("[data-testid^=enquiry-]").all()) await expect(card).not.toContainText(/balance|bank statement|£/i);
  await page.getByTestId("enquiry-ENQ-1").getByRole("button", { name: "Invite to an introduction" }).click();
  await page.getByRole("link", { name: "Try it in the introductions simulation" }).click();
  await expect(page.getByRole("heading", { name: "Invite investor INV-2B5 to an introduction" })).toBeVisible();

  await open(page, "/demo/investor");
  await expect(page.locator("#reviews")).toContainText("Reply from Fernhollow Homes Ltd");
});

test("each investor message says which project it is about", async ({ page }) => {
  await page.goto("/demo/investor");
  await view(page, "messages");
  for (const m of await page.locator("#messages li").all()) await expect(m.locator('a[href^="/marketplace/developments/"]')).toHaveCount(1);
  expect(await page.locator("#messages li").count()).toBe(3);
});

test("matches keep to the investor's must-haves, say why, and the link shows the same list", async ({ page }) => {
  await open(page, "/demo/investor", true);
  await view(page, "discover");
  const panel = page.locator("#discover");
  await expect(panel).toContainText("Matches your West Midlands preference, £25,000 loan size, HMO strategy and 12-month duration.");
  await expect(panel).toContainText("Not a full match. The strategy is New build, not HMO, BRRR or Refurbishment.");
  for (const wrong of ["Glasgow", "London"]) await expect(panel).not.toContainText(wrong);
  const n = await panel.locator("[data-testid^=match-]").count();
  await panel.getByRole("link", { name: `See all ${n} in the marketplace` }).click();
  await expect(page.locator("[data-testid=result-count]:visible")).toHaveText(`${n} developments`);
  for (const wrong of ["Glasgow", "London"]) await expect(page.getByRole("region", { name: "Results" })).not.toContainText(wrong);
});

test("what the investor declared is never shown as checked", async ({ page }) => {
  await open(page, "/demo/investor", true);
  await view(page, "verification");
  const declared = page.getByRole("region", { name: "What you told us" });
  await expect(declared).toContainText("Capital available to lend");
  await expect(declared).toContainText("Self-declared");
  await expect(declared).not.toContainText(/Passed|Verified/);
  await expect(page.locator("#verification")).toContainText("Under review");
});
