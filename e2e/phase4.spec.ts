import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function noAxeIssues(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

async function fresh(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
}

test("an operator drafts a listing, sees the funding and downside, and sends it for review", async ({ page }) => {
  await fresh(page, "/demo/list");
  await expect(page.getByTestId("demo-banner")).toBeVisible();

  // The worked example is filled in: 300k of costs less 60k of own money.
  await expect(page.getByTestId("draft-funding")).toHaveText("£240,000");
  await expect(page.getByTestId("draft-break-even")).toContainText("up to 16%");
  await expect(page.getByTestId("draft-fits")).toContainText("3 fictional profiles looking for HMO in East Midlands");

  // A return claim is refused, with the reason.
  const summary = page.getByLabel("Short description");
  await summary.fill("Fixed 12% return, guaranteed.");
  await expect(page.getByTestId("draft-problems")).toContainText("Listings never mention rates, returns or guarantees");
  await page.getByRole("button", { name: "Send for staff review (simulated)" }).click();
  await expect(page.locator("p[role=alert]", { hasText: "listed above first" })).toBeVisible();
  await summary.fill("A four-bed terrace converted into a six-bed licensed HMO near the station.");
  await expect(page.getByTestId("draft-problems")).toHaveCount(0);

  // Changing costs updates the funding sought: it is never typed in.
  await page.getByLabel("Your own money in the project (£)").fill("80000");
  await expect(page.getByTestId("draft-funding")).toHaveText("£220,000");
  await noAxeIssues(page);

  await page.getByRole("button", { name: "Send for staff review (simulated)" }).click();
  await expect(page.getByTestId("my-listings")).toContainText("Six-bed HMO conversion, Long Eaton (fictional)");
  await expect(page.getByTestId("my-listings")).toContainText("In staff review (simulated)");
  await expect(page.locator("main button:disabled")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/\d+(\.\d+)?% (return|interest|yield)/i);

  // Kept in this browser only.
  await page.reload();
  await expect(page.getByTestId("my-listings")).toContainText("DEV-001");
});

test("operators browse opt-in investor profiles with no private details", async ({ page }) => {
  await fresh(page, "/marketplace/investors?strategy=HMO&region=East%20Midlands&months=15");
  await expect(page.getByTestId("investor-count")).toHaveText("3 fictional profiles");
  await expect(page.getByTestId("operator-gate")).toContainText("only operators who have completed their sign-up checks");
  const list = page.getByTestId("investor-list");
  await expect(list).not.toContainText("£");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByTestId("investor-count")).toHaveText("10 fictional profiles");
  await page.getByLabel("Proof of funds passed").check();
  await expect(page.getByTestId("investor-count")).toHaveText("8 fictional profiles");

  // Inviting is a regulated step: it opens the demonstration notice and sends nothing.
  await page.getByTestId("investor-card").first().getByRole("button", { name: "Invite to an introduction" }).click();
  await expect(page.getByRole("dialog")).toContainText("switched off in demonstration mode");
  await expect(page.getByRole("dialog")).toContainText("Nothing has been sent");
  await page.getByRole("button", { name: "Keep exploring" }).click();
  await noAxeIssues(page);
});

test("an investor who opts in on the sign-up demo appears in the directory, and not before", async ({ page }) => {
  await fresh(page, "/marketplace/investors");
  await expect(page.getByText("Your profile (demonstration)")).toHaveCount(0);
  await page.evaluate(() => {
    const state = {
      side: "investor",
      step: 5,
      investor: { name: "Sam Ellery (fictional)", identity: { outcome: "pass", checkedOn: "2026-12-18" }, strategies: ["HMO"], regions: ["East Midlands"], durationMonths: [6, 18], discoverable: true, risk: {} },
    };
    window.localStorage.setItem("cosignal.onboarding.v1", JSON.stringify(state));
  });
  await page.reload();
  const mine = page.getByTestId("investor-card").filter({ hasText: "Your profile (demonstration)" });
  await expect(mine).toBeVisible();
  await expect(mine).not.toContainText("Sam Ellery");
});
