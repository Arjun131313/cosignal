import { expect, test, type Page } from "@playwright/test";
import { view } from "./helpers";

async function fresh(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
}

const status = (page: Page) => page.getByTestId("intro-status");
const alert = (page: Page, text: RegExp | string) => page.locator("p[role=alert]:visible", { hasText: text });

async function noDisabledButtons(page: Page) {
  expect(await page.locator("button:visible[disabled]").count()).toBe(0);
}

/** One part of an open introduction at a time. */
async function part(page: Page, name: "Conversation" | "Documents" | "Due diligence" | "Terms") {
  await page.getByRole("navigation", { name: "Parts of this introduction" }).getByRole("link", { name, exact: true }).click();
}

async function actAs(page: Page, side: "investor" | "operator") {
  await page.getByRole("button", { name: side === "investor" ? "Capital investor" : "Operator of the listing" }).click();
}

test("an investor and an operator go from interest to terms recorded by both, with no disabled buttons", async ({ page }) => {
  await fresh(page, "/marketplace/developments/sneinton-seven-bed-hmo");
  await page.getByRole("button", { name: "Express interest" }).click();
  await expect(page.getByRole("dialog")).toContainText("Nothing has been sent and nobody has been contacted.");
  await page.getByRole("link", { name: "Try it in the simulation" }).click();

  await expect(page.getByRole("heading", { name: /Ask Fernhollow Homes Ltd for an introduction/ })).toBeVisible();
  await expect(page.locator("[data-testid=demo-banner]:visible")).toBeVisible();
  await page.getByRole("button", { name: "Send the request (simulated)" }).click();
  await expect(status(page)).toHaveText("Waiting for an answer");

  // Mutual acceptance: the investor cannot accept their own request.
  await expect(page.getByRole("button", { name: "Accept the introduction" })).toHaveCount(0);
  await page.getByRole("button", { name: "Switch side to answer" }).click();
  await page.getByRole("button", { name: "Accept the introduction" }).click();
  await expect(status(page)).toHaveText("Accepted by both");

  // The operator cannot tick the investor's due diligence.
  await part(page, "Due diligence");
  await page.getByLabel("Visit the property").selectOption("done");
  await expect(alert(page, "belongs to the investor")).toBeVisible();

  await actAs(page, "investor");
  await part(page, "Conversation");
  await page.getByLabel("Write to the operator").fill("What contingency is in the cost schedule?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("list", { name: "Messages" }).getByText("What contingency is in the cost schedule?")).toBeVisible();
  await expect(page.getByText(/Fictional reply/).first()).toBeVisible();

  await part(page, "Documents");
  // Opening one document is not reviewing it, and never stands for the other five.
  await expect(page.getByTestId("doc-summary")).toHaveText("0 of 6 documents opened. 0 of 6 marked as reviewed. 0 outstanding questions.");
  await page.getByRole("button", { name: "Open Independent valuation report (RICS)" }).click();
  const valuation = page.getByRole("figure", { name: /Preview of Independent valuation/ });
  await expect(valuation).toContainText("Fictional document");
  for (const q of ["Who instructed the valuer?", "Does the value assume all seven rooms are let?"]) {
    await valuation.getByLabel("Question about this document").fill(q);
    await valuation.getByRole("button", { name: "Ask the operator" }).click();
  }
  await expect(page.getByTestId("doc-summary")).toHaveText("1 of 6 documents opened. 0 of 6 marked as reviewed. 2 outstanding questions.");
  await expect(page.getByRole("list", { name: "Progress" })).toContainText("Documents reviewed: 0 of 6 (not yet)");
  await valuation.getByLabel("I have reviewed this document").check();
  await expect(page.getByTestId("doc-summary")).toContainText("1 of 6 marked as reviewed");

  // Terms wait for due diligence, and the reason is shown instead of a disabled button.
  await noDisabledButtons(page);
  await part(page, "Terms");
  await page.getByRole("button", { name: "Confirm these terms as the investor" }).click();
  await expect(alert(page, "finish their due diligence")).toBeVisible();
  await part(page, "Due diligence");
  for (const [label, answer] of [[/^Read the valuation/, "done"], [/^Visit the property/, "declined"], [/independent legal advice/, "more"], [/independent financial advice/, "declined"], [/lose some or all/, "done"]] as const)
    await page.getByLabel(label).selectOption(answer);
  await expect(page.getByText("Only 1 of 6 documents are marked as reviewed in Documents.")).toBeVisible();
  await part(page, "Terms");
  await expect(alert(page, "finish their due diligence")).toBeVisible();
  await part(page, "Due diligence");
  await page.getByLabel(/independent legal advice/).selectOption("done");
  await part(page, "Terms");

  // Below the advertised smallest loan needs a reason, kept on the record.
  await page.getByLabel("Amount agreed (£)").fill("5000");
  await page.getByRole("button", { name: "Confirm these terms as the investor" }).click();
  await expect(alert(page, "The listing asks for at least £10,000")).toBeVisible();

  await page.getByLabel("Amount agreed (£)").fill("40000");
  await page.getByLabel("Length (months)").fill("12");
  await page.getByRole("button", { name: "Confirm these terms as the investor" }).click();
  await expect(page.getByTestId("terms-record")).toContainText("Confirmed by the investor only");

  await actAs(page, "operator");
  await part(page, "Documents");
  await expect(page.getByText("Marked as reviewed by the investor")).toBeVisible();
  await part(page, "Terms");
  await page.getByRole("button", { name: "Confirm these terms as the operator" }).click();
  await expect(status(page)).toHaveText("Terms recorded by both");
  await expect(page.getByText("Both sides have recorded the same terms.")).toBeVisible();
  const body = (await page.locator("body").innerText()).toLowerCase();
  for (const banned of ["% a year", "% p.a", "interest rate:", "yield"]) expect(body).not.toContain(banned);
  await noDisabledButtons(page);

  // The same development carries on into the loan record.
  await page.getByRole("link", { name: "Open the loan record" }).click();
  await expect(page).toHaveURL(/\/demo\/loan\?intro=INT-102$/);
  await expect(page.getByRole("heading", { name: "Seven-bed HMO conversion, Sneinton, Nottingham" })).toBeVisible();
  await expect(page.getByText("L-1102 with Fernhollow Homes Ltd: £40,000 for 12 months")).toBeVisible();
  await expect(page.getByText("1 of 6 confirmed by both")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Six-bed");

  // Neither side can confirm the repayment of money nobody has confirmed sending.
  const repaid = page.getByTestId("demo-milestone-6");
  const confirm = repaid.getByRole("button", { name: /^Confirm: Capital repaid/ });
  await confirm.click();
  await expect(repaid.getByRole("alert")).toContainText("is not confirmed by both sides");
  await expect(repaid.getByRole("button", { name: "Yes, confirm it" })).toHaveCount(0);

  // The separate route keeps the evidence, and the result never counts as an ordinary confirmation.
  for (const who of ["The investor", "The operator"]) {
    await page.getByText(who, { exact: true }).click();
    await confirm.click();
    await repaid.getByText("It was repaid early, or before it was recorded here").click();
    await repaid.getByRole("button", { name: "Record it as an exception" }).click();
    await expect(repaid.getByText("Describe the evidence in a sentence")).toBeVisible();
    await repaid.getByLabel("Evidence you hold").fill("Solicitor's completion statement dated 3 March 2027.");
    await repaid.getByRole("button", { name: "Record it as an exception" }).click();
  }
  await expect(repaid).toContainText("Exception, not counted");
  await expect(page.getByText("1 of 6 confirmed by both")).toBeVisible();

  // It is still there after a refresh.
  await page.reload();
  await expect(page.getByTestId("demo-milestone-6")).toContainText("Exception, not counted");
});

test("an operator answers a waiting request and invites an investor from the directory", async ({ page }) => {
  await fresh(page, "/demo/operator");
  await view(page, "enquiries");
  await page.getByRole("link", { name: "Answer introduction requests" }).click();
  await page.getByRole("link", { name: /INT-101/ }).click();
  await expect(page.locator("article").getByText("Investor INV-3K7")).toBeVisible();
  await expect(page.locator("article:visible")).not.toContainText(/balance|bank statement/i);
  await page.getByRole("button", { name: "Accept the introduction" }).click();
  await expect(status(page)).toHaveText("Accepted by both");

  await page.goto("/demo/introductions?invite=INV-8Q2");
  await expect(page.getByRole("heading", { name: "Invite investor INV-8Q2 to an introduction" })).toBeVisible();
  await page.getByRole("button", { name: "Send the invitation (simulated)" }).click();
  await expect(status(page)).toHaveText("Waiting for an answer");
  await page.getByRole("button", { name: "Withdraw the request" }).click();
  await expect(status(page)).toHaveText("Withdrawn");
});

test("a request from an operator's profile is about a project the visitor chose", async ({ page }) => {
  await fresh(page, "/marketplace/operators/larchmere");
  await page.getByRole("button", { name: "Request an introduction" }).click();
  await page.getByRole("link", { name: "Try it in the simulation" }).click();
  const note = page.getByLabel("Your note to the operator");
  await expect(note).toHaveValue(/Walthamstow|London/);
  await page.getByLabel("Which project").selectOption("greenwich-twelve-apartments");
  await expect(note).toHaveValue(/twelve/i);
  await page.getByRole("button", { name: "Send the request (simulated)" }).click();
  await expect(page.locator("#h-room")).toContainText(/twelve/i);
});

test("a question first, a visit, a pause and a close all stay on the introduction", async ({ page }) => {
  await fresh(page, "/demo/introductions?as=operator&id=INT-101");
  await page.waitForLoadState("networkidle");
  await page.getByText("Ask a question first").click();
  await page.getByLabel("Your question").fill("Ring me on 07700 900123 to talk");
  await page.getByRole("button", { name: "Send the question" }).click();
  await expect(alert(page, "Leave out email addresses")).toBeVisible();
  await page.getByLabel("Your question").fill("Have you lent to a project like this before?");
  await page.getByRole("button", { name: "Send the question" }).click();
  await expect(status(page)).toHaveText("More information requested");
  await page.getByRole("button", { name: "Accept the introduction" }).click();

  await page.getByText("Suggest a date", { exact: true }).click();
  await page.getByLabel("Date", { exact: true }).fill("2030-01-08");
  await page.getByRole("button", { name: "Suggest this date" }).click();
  await expect(page.getByTestId("meeting")).toContainText("Site visit on 8 January 2030. Suggested by the operator, not agreed yet.");
  await expect(page.getByRole("button", { name: "Agree to this date" })).toHaveCount(0);

  await page.getByText("Pause, close or block this introduction").click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(status(page)).toHaveText("Paused");
  await expect(page.getByLabel("Write to the investor")).toHaveCount(0);
  await page.getByRole("button", { name: "Start it again" }).click();
  await expect(page.getByLabel("Write to the investor")).toBeVisible();

  await page.getByRole("button", { name: "Close the introduction" }).click();
  await expect(alert(page, "Choose a reason first")).toBeVisible();
  await page.getByLabel(/Reason for closing/).selectOption("The timing does not work");
  await page.getByRole("button", { name: "Close the introduction" }).click();
  await expect(status(page)).toHaveText("Closed");
  await expect(page.getByRole("region", { name: "History" })).toContainText("closed the introduction. Reason: the timing does not work.");
  await noDisabledButtons(page);
});
