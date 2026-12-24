import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const cont = (page: Page) => page.locator("section[aria-labelledby=step-title]").getByRole("button", { name: "Continue" });

async function noAxeIssues(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/join");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
});

test("a capital investor completes every sign-up check in the demonstration", async ({ page }) => {
  await expect(page.getByTestId("demo-banner")).toBeVisible();
  await page.getByRole("button", { name: /I have capital to lend/ }).click();

  // About you: pressing Continue early explains what is missing instead of being greyed out.
  await cont(page).click();
  await expect(page.locator("p[role=alert]", { hasText: "Say whether you have lent before" })).toBeVisible();
  await page.getByLabel("Once or twice").check();
  await page.getByLabel("Which investor category").selectOption("hnw");
  await cont(page).click();

  // Preferences
  await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible();
  await page.getByText("HMO", { exact: true }).click();
  await page.getByText("East Midlands", { exact: true }).click();
  await page.getByLabel("Capital you might lend in total").selectOption("50-100");
  await cont(page).click();

  // Risks: a wrong answer is highlighted with the reason.
  await expect(page.getByRole("heading", { name: "Risks" })).toBeVisible();
  await page.getByLabel("No, the property protects me fully").check();
  await cont(page).click();
  await expect(page.locator("p[role=alert]", { hasText: "need another look" })).toBeVisible();
  await expect(page.getByText("We never set rates, hold or move money.")).toBeVisible();
  await page.getByRole("group", { name: /lose some or all/ }).getByLabel("Yes").check();
  await page.getByRole("group", { name: /Financial Services Compensation Scheme/ }).getByLabel("No").check();
  await page.getByLabel("No, usually not until the loan is repaid").check();
  await page.getByLabel(/You and the operator agree terms privately/).check();
  await page.getByRole("group", { name: /single loan/ }).getByLabel("No").check();
  await page.getByLabel("No, the operator may pay late or not at all").check();
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByTestId("risk-ok")).toBeVisible();
  await noAxeIssues(page);
  await cont(page).click();

  // Identity (simulated), marked as planned so nobody looks for an upload today.
  await expect(page.getByTestId("today-note")).toContainText("We do not ask for photo ID today");
  await expect(page.getByRole("heading", { name: "Identity" })).toBeVisible();
  await page.getByRole("button", { name: "Run identity check (simulated)" }).click();
  await expect(page.getByTestId("identity-result")).toHaveText("Identity matched (simulated).");
  await cont(page).click();

  // Proof of funds (simulated): evidence below the declared range needs attention.
  await expect(page.getByRole("heading", { name: "Proof of funds" })).toBeVisible();
  await expect(page.getByTestId("today-note")).toContainText("We do not ask for bank statements today");
  await page.getByLabel("Funds the provider would see evidence for").selectOption("10-50");
  await page.getByRole("button", { name: "Send to provider (simulated)" }).click();
  await cont(page).click();
  await expect(page.locator("p[role=alert]", { hasText: "below the range you declared" })).toBeVisible();
  await page.getByLabel("Funds the provider would see evidence for").selectOption("50-100");
  await page.getByRole("button", { name: "Send to provider (simulated)" }).click();
  await cont(page).click();

  // Summary: every check passed, and the operator view leaks nothing private.
  await expect(page.getByRole("heading", { name: "Your checks" })).toBeVisible();
  await expect(page.getByTestId("finish")).toContainText("All checks passed in the demonstration.");
  const view = page.getByTestId("operator-view");
  // Off by default: operators cannot find the investor until they opt in.
  await expect(view).toContainText("Operators cannot find you");
  await page.getByLabel(/Let operators who have completed their sign-up checks find/).check();
  await expect(view).toContainText("Interested in: HMO");
  await expect(view).not.toContainText("Sam Ellery");
  await expect(view).not.toContainText("£50,000");
  await noAxeIssues(page);

  // Nothing on the whole journey is disabled.
  await expect(page.locator("section[aria-labelledby=step-title] button:disabled")).toHaveCount(0);

  // Progress survives a reload (it lives in this browser only).
  await page.reload();
  await expect(page.getByTestId("finish")).toContainText("All checks passed");
});

test("an operator completes the checks, and a troubled company goes to staff review", async ({ page }) => {
  await page.getByRole("button", { name: /I run property projects/ }).click();

  // A real-looking company number is refused: only fictional ZZ numbers work.
  const number = page.getByLabel("Company number");
  await number.fill("12345678");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.locator("p[role=alert]", { hasText: "only fictional numbers starting ZZ" })).toBeVisible();

  // A company in liquidation is flagged for staff, never shown as passed.
  await number.fill("ZZ000003");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByTestId("company-found")).toBeVisible();
  await expect(page.getByText(/Insolvency.*Needs staff review/)).toBeVisible();

  await number.fill("ZZ000001");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByText(/Companies House: Passed/)).toBeVisible();
  // A name match stays amber until staff confirm it.
  await expect(page.getByText("Directorship: Needs staff review")).toBeVisible();
  await page.getByRole("button", { name: "Simulate staff confirming the director match" }).click();
  await expect(page.getByText("Directorship: Passed")).toBeVisible();
  await cont(page).click();

  // Track record: needs at least one loan and the completeness declaration.
  await expect(page.getByRole("heading", { name: "Track record" })).toBeVisible();
  await cont(page).click();
  await expect(page.locator("p[role=alert]", { hasText: "Add at least one past loan" })).toBeVisible();
  await page.getByRole("button", { name: "Add loan" }).click();
  await expect(page.getByTestId("projects")).toContainText("self-reported");
  await page.getByLabel(/I have listed every private loan/).check();
  await cont(page).click();

  await page.getByRole("button", { name: "Run identity check (simulated)" }).click();
  await cont(page).click();

  // References
  await expect(page.getByRole("heading", { name: "References" })).toBeVisible();
  await page.getByRole("button", { name: "Ask staff to contact them (simulated)" }).click();
  await expect(page.getByText("Professional references: In progress")).toBeVisible();
  await cont(page).click();
  await expect(page.locator("p[role=alert]", { hasText: "still waiting for replies" })).toBeVisible();
  await page.getByRole("button", { name: "Simulate replies from both references" }).click();
  await cont(page).click();

  await expect(page.getByTestId("check-summary")).toBeVisible();
  await expect(page.getByTestId("check-summary")).toContainText("Track record: self-reported");
  await expect(page.getByTestId("finish")).toContainText("All checks passed in the demonstration.");
  await expect(page.getByTestId("check-summary")).not.toContainText(/(?<!not a )credit check|guarantee|(?<!not )audit/i);
  await expect(page.locator("section[aria-labelledby=step-title] button:disabled")).toHaveCount(0);
  await noAxeIssues(page);
});

test("the sign-up checks demo is linked from the sign-up page and the demo page", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByText("What we ask for after you sign up").click();
  await expect(page.getByText("We do not ask for passports, bank statements or card details.")).toBeVisible();
  await expect(page.getByRole("link", { name: "see how they would work" })).toHaveAttribute("href", "/demo/join");
  await page.goto("/demo");
  await expect(page.getByRole("link", { name: "Joining, with checks" })).toHaveAttribute("href", "/demo/join");
});
