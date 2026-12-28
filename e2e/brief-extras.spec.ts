import { expect, test, type Page } from "@playwright/test";
import { view } from "./helpers";

// The rest of the brief: document control, reports and blocking, part repayments, saved tests, review challenges, dated copies.

async function fresh(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await page.waitForLoadState("networkidle");
}

const as = (page: Page, side: "Capital investor" | "Operator of the listing") => page.getByRole("button", { name: side }).click();

async function accepted(page: Page) {
  await fresh(page, "/demo/introductions?start=sneinton-seven-bed-hmo");
  await page.getByRole("button", { name: "Send the request (simulated)" }).click();
  await as(page, "Operator of the listing");
  await page.getByRole("button", { name: "Accept the introduction" }).click();
}

test("the operator controls each document, and the investor reads a new version again", async ({ page }) => {
  await accepted(page);
  await page.getByRole("navigation", { name: "Parts of this introduction" }).getByRole("link", { name: "Documents", exact: true }).click();
  const first = page.locator('[data-testid^="doc-"][data-testid*="aluation"]').first();
  await as(page, "Capital investor");
  await first.getByRole("button", { name: /^Open/ }).click();
  await first.getByLabel("I have reviewed this document").check();
  await expect(page.getByTestId("doc-summary")).toContainText("1 of 6 marked as reviewed");
  await first.getByRole("button", { name: "Download a copy" }).click();
  await expect(first.getByRole("alert")).toContainText("has not allowed a copy");

  await as(page, "Operator of the listing");
  await first.getByText(/Change access or version/).click();
  await first.getByRole("button", { name: "Allow copies" }).click();
  await first.getByLabel("What changed in the new version").fill("Floor area corrected by the valuer.");
  await first.getByRole("button", { name: "Add version 2 (simulated)" }).click();
  await expect(page.getByTestId("doc-summary")).toContainText("0 of 6 marked as reviewed");

  await as(page, "Capital investor");
  await expect(first).toContainText("This version not opened yet");
  if (!(await first.getByRole("button", { name: "Download a copy" }).isVisible())) await first.getByRole("button", { name: /^Open/ }).click();
  const file = page.waitForEvent("download");
  await first.getByRole("button", { name: "Download a copy" }).click();
  expect((await file).suggestedFilename()).toMatch(/^INT-102-.*-v2\.txt$/);

  await as(page, "Operator of the listing");
  await first.getByText(/Change access or version/).click();
  await first.getByRole("button", { name: "Stop access now" }).click();
  await as(page, "Capital investor");
  await first.getByRole("button", { name: /^Open/ }).click();
  await expect(first.getByRole("alert")).toContainText("stopped access");
  await page.getByText(/Who opened or changed what/).click();
  await expect(page.getByTestId("doc-log")).toContainText("the investor downloaded version 2");
});

test("a message can be reported, and blocking closes everything until it is undone", async ({ page }) => {
  await accepted(page);
  await page.getByLabel("Write to the investor").fill("You need to decide today.");
  await page.getByLabel("Point to a document (optional)").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Send message" }).click();
  await as(page, "Capital investor");
  const sent = page.getByRole("list", { name: "Messages" }).getByRole("listitem").filter({ hasText: "You need to decide today." });
  await expect(sent).toContainText("About a document in the room:");
  await sent.getByText("Report", { exact: true }).click();
  await sent.getByRole("button", { name: "Report this message" }).click();
  await expect(sent.getByRole("alert")).toContainText("Choose what is wrong");
  await sent.getByLabel("What is wrong with this message").selectOption("Pressure to decide or send money");
  await sent.getByRole("button", { name: "Report this message" }).click();
  await expect(sent).toContainText("nobody has been told");

  await page.getByText("Pause, close or block this introduction").click();
  await page.getByRole("button", { name: "Block the operator" }).click();
  await expect(page.getByTestId("intro-status")).toHaveText("Blocked");
  await expect(page.getByLabel("Write to the operator")).toHaveCount(0);
  await as(page, "Operator of the listing");
  await expect(page.getByText("The other side has blocked this conversation")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove the block" })).toHaveCount(0);
  await as(page, "Capital investor");
  await page.getByRole("button", { name: "Remove the block" }).click();
  await expect(page.getByLabel("Write to the operator")).toBeVisible();
});

test("a part repayment counts only once the other side agrees, after evidence", async ({ page }) => {
  await fresh(page, "/demo/loan");
  const money = page.getByTestId("loan-money");
  await expect(money).toContainText("£40,000 of capital still owed.");
  await page.getByText("The operator", { exact: true }).click();
  await money.getByText("Record an amount").click();
  await money.getByLabel("Amount (£)").fill("40,000");
  await money.getByLabel("Date paid").fill("2026-12-20");
  await money.getByRole("button", { name: "Record it as the operator" }).click();
  await expect(money.getByRole("alert")).toContainText("Capital repaid");
  await money.getByLabel("Amount (£)").fill("10,000");
  await money.getByRole("button", { name: "Record it as the operator" }).click();
  await expect(money).toContainText("£40,000 of capital still owed. 1 entry is not counted yet");

  await page.getByText("The investor", { exact: true }).click();
  const entry = money.getByTestId("money-1");
  for (const name of [/^Confirm:/, /^I have seen this:/, /^Ask for evidence:/, /^Disagree:/]) await expect(entry.getByRole("button", { name })).toBeVisible();
  await entry.getByRole("button", { name: /^Ask for evidence:/ }).click();
  await entry.getByLabel("What do you need to see?").fill("The bank reference, please.");
  await entry.getByRole("button", { name: "Add this to the record" }).click();
  await expect(entry).toContainText("Evidence asked for");
  await page.getByText("The operator", { exact: true }).click();
  await entry.getByRole("button", { name: /^Describe the evidence:/ }).click();
  await entry.getByLabel("What evidence do you hold?").fill("Reference FH1042 on 20 December.");
  await entry.getByRole("button", { name: "Add this to the record" }).click();
  await page.getByText("The investor", { exact: true }).click();
  await entry.getByRole("button", { name: /^Confirm:/ }).click();
  await expect(money).toContainText("£30,000 of capital still owed.");
  await expect(entry).toContainText("Confirmed by both");
});

test("an investor keeps two tests side by side, and they stay after a reload", async ({ page }) => {
  await fresh(page, "/marketplace/developments/sneinton-seven-bed-hmo");
  const panel = page.getByTestId("sensitivity");
  const saved = page.getByTestId("saved-tests");
  await saved.locator("summary").click();
  await saved.getByRole("button", { name: "Save this test" }).click();
  await expect(saved.getByRole("alert")).toContainText("Give this test a name");
  await saved.getByLabel("Name for the numbers showing now").fill("As planned");
  await saved.getByRole("button", { name: "Save this test" }).click();
  await panel.getByRole("button", { name: "Severe" }).click();
  await saved.getByLabel("Name for the numbers showing now").fill("Bad year");
  await saved.getByRole("button", { name: "Save this test" }).click();
  await expect(saved.getByRole("row")).toHaveCount(3);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await saved.locator("summary").click();
  await saved.getByRole("button", { name: "Open Bad year" }).click();
  await expect(panel.getByRole("button", { name: "Severe" })).toHaveAttribute("aria-pressed", "true");
  await saved.getByRole("button", { name: "Remove As planned" }).click();
  await expect(saved.getByRole("row")).toHaveCount(2);
});

test("a challenged review stays on the public profile with the challenge beside it", async ({ page }) => {
  await fresh(page, "/demo/operator");
  await view(page, "reviews");
  const review = page.getByTestId("operator-review").filter({ hasText: "about five weeks late" });
  await review.getByText("Challenge this review").click();
  await review.getByLabel("What is wrong with it").selectOption("It is about a different loan");
  await review.getByLabel("What shows this").fill("That refinance was on the Beeston loan, not this one.");
  await review.getByRole("button", { name: "Send the challenge (simulated)" }).click();
  await expect(review).toContainText("You challenged this");
  await page.goto("/marketplace/operators/fernhollow");
  await expect(page.getByTestId("review-challenged")).toContainText("It stays here and still counts");
  await expect(page.getByText("about five weeks late")).toBeVisible();
  await expect(page.getByLabel("Average for each point")).toContainText("Communication4.2 (lowest 2)");
});

test("the monthly report and the dated record can be read, and an old copy is spotted", async ({ page }) => {
  await page.goto("/demo/investor/report");
  await expect(page.getByTestId("report-totals")).toContainText("£95,000");
  await page.getByRole("link", { name: "August 2026" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Monthly report, August 2026" })).toBeVisible();
  await expect(page.getByTestId("report-totals").filter({ visible: true })).toContainText("Newly lent this month£40,000");

  await page.goto("/demo/operator/record");
  const code = await page.getByTestId("record-code").innerText();
  await page.getByLabel("Code printed on the copy").fill(code);
  await page.getByRole("button", { name: "Check the code" }).click();
  await expect(page.getByTestId("record-check")).toContainText("matches today’s figures. That copy is current until 17 March 2027");
  await page.getByLabel("Code printed on the copy").fill("20261201-ABC123");
  await page.getByRole("button", { name: "Check the code" }).click();
  await expect(page.getByTestId("record-check")).toContainText("does not match");
});
