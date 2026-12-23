import { expect, test } from "@playwright/test";
import { sharedLoan } from "./loan";
import { isLocal, noA11yProblems, person } from "./people";

test.skip(!isLocal, "local copy not running");

/** The loan starts nine and a half months ago for a year, so the plan is open whenever this runs. */
const start = new Date(Date.now() - 290 * 86_400_000).toISOString().slice(0, 10);
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

test("the operator writes a repayment plan and asks for more time; the lender answers; the original date stays", async ({ browser }) => {
  test.setTimeout(180_000);
  const [rob, eve] = await Promise.all([person(browser, "Rob Teal", { roles: ["operator"] }), person(browser, "Eve Marsh", { roles: ["investor"] })]);
  const loan = await sharedLoan(rob, eve, "Canal Row (fictional)", start);

  await rob.goto("/app");
  await expect(rob.getByText("Tell the lender how you will repay this loan.")).toBeVisible();
  await eve.goto(`${loan}#repayment`);
  await eve.reload();
  await expect(eve.getByText("The operator has not said how this will be repaid yet.", { exact: false })).toBeVisible();
  await expect(eve.getByText("Ask for more time")).toHaveCount(0);

  await rob.goto(`${loan}#repayment`, { waitUntil: "networkidle" });
  const plan = rob.getByRole("form", { name: "Repayment plan" });
  await plan.getByLabel("Refinancing").check();
  await plan.getByRole("button", { name: "Save plan" }).click();
  await expect(rob.getByText("0 of 6 steps ticked.", { exact: false })).toBeVisible();
  await rob.getByRole("button", { name: /^Tick ?: Valuation booked/ }).click();
  await expect(rob.getByText("1 of 6 steps ticked.", { exact: false })).toBeVisible();

  await rob.getByText("Ask for more time", { exact: true }).first().click();
  const ask = rob.getByRole("form", { name: "Ask for more time" });
  await ask.getByLabel("New date").fill(inDays(200));
  await ask.getByLabel("Why you need it").fill("Too short");
  await ask.getByRole("button", { name: "Send request" }).click();
  await expect(rob.getByText("reason in 20 to 1,000 characters", { exact: false })).toBeVisible();
  await expect(ask.getByLabel("New date")).toHaveValue(inDays(200));
  await ask.getByLabel("Why you need it").fill("The new lender's valuer cannot visit until next month.");
  await ask.getByRole("button", { name: "Send request" }).click();
  await expect(rob.getByText("Waiting for the lender")).toBeVisible();
  await noA11yProblems(rob);

  await eve.goto("/app");
  await expect(eve.getByText("More time asked for")).toBeVisible();
  await eve.goto(`${loan}#repayment`, { waitUntil: "networkidle" });
  await expect(eve.getByRole("list", { name: "Repayment steps" })).toContainText("Valuation booked");
  await expect(eve.getByText("The new lender's valuer cannot visit until next month.")).toBeVisible();
  await noA11yProblems(eve);
  await eve.getByRole("button", { name: "Accept the new date" }).click();
  await expect(eve.getByText("Accepted by the lender")).toBeVisible();
  await expect(eve.getByTestId("due-dates")).toContainText("Original due date");
  await expect(eve.getByTestId("due-dates")).toContainText("Later date, accepted here by the lender");
  // The summary keeps the original date in front, with the later one beside it.
  await expect(eve.getByTestId("loan-summary")).toContainText("Original due date");
  await expect(eve.getByTestId("loan-summary")).toContainText("Later date accepted:");
  await eve.getByRole("navigation", { name: "Parts of this loan" }).getByRole("link", { name: "History" }).click();
  await expect(eve.getByRole("heading", { name: "History" })).toBeInViewport();
  await eve.goto("/app/repayments");
  await expect(eve.getByText("Later date accepted:", { exact: false })).toBeVisible();
  await rob.goto("/app/notifications");
  await expect(rob.getByText("The lender accepted your request for more time on one of your loans.")).toBeVisible();
  // Each notification names its loan.
  await expect(rob.getByRole("main").getByText("Canal Row (fictional)").first()).toBeVisible();
  await rob.goto("/app/deals");
  await expect(rob.getByRole("list", { name: "Your loan records" })).toContainText("Later date accepted:");
});
