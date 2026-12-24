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
  await page.getByLabel(/I have visited the property/).click();
  await expect(alert(page, "belongs to the investor")).toBeVisible();

  await actAs(page, "investor");
  await page.getByLabel("Write to the operator").fill("What contingency is in the cost schedule?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("What contingency is in the cost schedule?")).toBeVisible();
  await expect(page.getByText(/Fictional reply/).first()).toBeVisible();

  await page.getByRole("button", { name: "Open", exact: true }).first().click();
  await expect(page.getByRole("figure", { name: /Preview of/ })).toContainText("Fictional document");

  // Terms wait for due diligence, and the reason is shown instead of a disabled button.
  await noDisabledButtons(page);
  await page.getByRole("button", { name: "Confirm these terms as the investor" }).click();
  await expect(alert(page, "finish their due diligence")).toBeVisible();
  for (const label of [/I have read the valuation/, /I have visited the property/, /independent legal advice/, /independent financial advice/, /lose some or all/]) await page.getByLabel(label).check();

  await page.getByLabel("Amount agreed (£)").fill("40000");
  await page.getByLabel("Length (months)").fill("12");
  await page.getByRole("button", { name: "Confirm these terms as the investor" }).click();
  await expect(page.getByTestId("terms-record")).toContainText("Confirmed by the investor only");

  await actAs(page, "operator");
  await expect(page.getByText(/Opened by the investor/).first()).toBeVisible();
  await page.getByRole("button", { name: "Confirm these terms as the operator" }).click();
  await expect(status(page)).toHaveText("Terms recorded by both");
  await expect(page.getByText("Both sides have recorded the same terms.")).toBeVisible();
  const body = (await page.locator("body").innerText()).toLowerCase();
  for (const banned of ["% a year", "% p.a", "interest rate:", "yield"]) expect(body).not.toContain(banned);
  await noDisabledButtons(page);
  await page.getByRole("link", { name: "See how a loan is tracked" }).click();
  await expect(page).toHaveURL(/\/demo\/loan$/);
});

test("an operator answers a waiting request and invites an investor from the directory", async ({ page }) => {
  await fresh(page, "/demo/operator");
  await view(page, "enquiries");
  await page.getByRole("link", { name: "Answer introduction requests" }).click();
  await page.getByRole("link", { name: /INT-101/ }).click();
  await expect(page.getByText("Investor INV-3K7")).toBeVisible();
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
