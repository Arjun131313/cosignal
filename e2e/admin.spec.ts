import { expect, test, type Page } from "@playwright/test";
import { view } from "./helpers";

// Phase 8: the simulated staff console. Reasons are required, decisions are logged, and suspensions need two people.

async function open(page: Page, path: string, clear = false) {
  await page.goto(path);
  if (clear) {
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  }
  await page.waitForLoadState("networkidle");
}

/** Cases are closed rows; open one by its heading. */
async function openCase(page: Page, id: string) {
  const c = page.getByTestId(`case-${id}`);
  const head = c.locator("h3 button");
  if ((await head.getAttribute("aria-expanded")) !== "true") await head.click();
  return c;
}

const alert = (page: Page, text: RegExp | string) => page.locator("p[role=alert]:visible", { hasText: text });

test("staff decide cases with a reason, and every decision lands in the audit log", async ({ page }) => {
  await open(page, "/demo/admin", true);
  await expect(page.getByRole("heading", { name: "Staff console, simulated" })).toBeVisible();
  await expect(page.locator("#overview")).toContainText("Open cases7");

  const flag = await openCase(page, "INT-031");
  await flag.getByRole("button", { name: "Record the decision" }).click();
  await expect(alert(page, "Choose a decision")).toBeVisible();
  await flag.locator("label").filter({ hasText: "Keep as self-reported" }).click();
  await flag.getByRole("button", { name: "Record the decision" }).click();
  await expect(alert(page, "at least 10 characters")).toBeVisible();
  await flag.getByLabel("Reason").fill("Repayment date conflicts with the charge register.");
  await flag.getByRole("button", { name: "Record the decision" }).click();
  await expect(flag).toContainText("Closed");
  await expect(flag.getByRole("button", { name: "Record the decision" })).toHaveCount(0);

  // A complaint is acknowledged first, then closed.
  const complaint = await openCase(page, "CMP-012");
  await complaint.locator("label").filter({ hasText: "Acknowledge" }).click();
  await complaint.getByLabel("Reason").fill("Acknowledged and asked the operator for an update.");
  await complaint.getByRole("button", { name: "Record the decision" }).click();
  await expect(complaint).toContainText("In progress");
  await expect(complaint.locator("label").filter({ hasText: /^Acknowledge$/ })).toHaveCount(0);

  await expect(page.locator("#overview")).toContainText("Open cases6");
  await expect(page.locator("#overview")).toContainText("Complaints not acknowledged1");
  const log = page.getByTestId("audit-log");
  await expect(log).toContainText("Keep as self-reported: INT-031");
  await expect(log).toContainText("Acknowledge: CMP-012");
  await expect(page.locator("main:visible")).not.toContainText(/fraud/i);
  expect(await page.locator("button:visible[disabled]").count()).toBe(0);
});

test("a suspension needs a second staff member", async ({ page }) => {
  await open(page, "/demo/admin", true);
  await view(page, "accounts");
  const acc = page.getByTestId("account-ACC-OP-11");
  await acc.getByLabel("Reason to suspend").fill("Nine weeks without an update after two reminders.");
  await acc.getByRole("button", { name: "Propose a suspension" }).click();
  await expect(acc).toContainText("Suspension proposed by Reviewer A");
  await acc.getByRole("button", { name: "Confirm the suspension" }).click();
  await expect(alert(page, "second staff member")).toBeVisible();

  await page.getByRole("button", { name: "Reviewer B" }).click();
  await acc.getByRole("button", { name: "Confirm the suspension" }).click();
  await expect(acc).toContainText("Suspended");
  await expect(page.locator("#overview")).toContainText("Suspended accounts1");
  await expect(page.getByTestId("audit-log")).toContainText("Confirmed the suspension (second reviewer): ACC-OP-11");
});

test("a dispute recorded on the investor dashboard reaches the staff queue", async ({ page }) => {
  await open(page, "/demo/investor", true);
  const loan = page.getByTestId("loan-L-1042");
  await loan.getByRole("button", { name: "Dispute it" }).click();
  await loan.getByLabel("What does not match?").fill("No builders on site when I visited on 15 December.");
  await loan.getByRole("button", { name: "Record the dispute" }).click();
  await expect(loan).toContainText("This stays on the record");

  await open(page, "/demo/admin");
  const c = await openCase(page, "DSP-L-1042");
  await expect(c).toContainText("No builders on site");
  await c.locator("label").filter({ hasText: "Add a staff note" }).click();
  await c.getByLabel("Reason").fill("Asked both sides for dated photos of the site.");
  await c.getByRole("button", { name: "Record this" }).click();
  await expect(c).toContainText("In progress");
});
