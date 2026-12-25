import { expect, test, type Page } from "@playwright/test";
import { openPart, openStep, sharedLoan } from "./loan";
import { isLocal, noA11yProblems, person } from "./people";

test.skip(!isLocal, "local copy not running");

const start = new Date(Date.now() - 300 * 86_400_000).toISOString().slice(0, 10);
const reload = async (page: Page) => void (await page.reload({ waitUntil: "networkidle" }));

test("no repayment before the transfer, two softer answers, and changed terms that need agreeing again", async ({ browser }) => {
  test.setTimeout(240_000);
  const [gus, ada] = await Promise.all([person(browser, "Gus Fern", { roles: ["operator"] }), person(browser, "Ada Rook", { roles: ["investor"] })]);
  const loan = await sharedLoan(gus, ada, "Weir Cottages (fictional)", start);

  await gus.goto(loan, { waitUntil: "networkidle" });
  const repaid = await openStep(gus, 9);
  await expect(repaid.getByText("You cannot both confirm a repayment", { exact: false })).toBeVisible();
  await expect(repaid.getByRole("radio", { name: "Confirm" })).toHaveCount(0);

  const funds = await openStep(gus, 5);
  await funds.getByRole("radio", { name: "Confirm" }).check();
  await funds.getByRole("button", { name: "Record" }).click();
  await expect(gus.getByText(/^Recorded: Funds transferred/)).toBeVisible();

  await ada.goto(loan, { waitUntil: "networkidle" });
  const hers = await openStep(ada, 5);
  await hers.getByRole("radio", { name: "I need more evidence" }).check();
  await hers.getByRole("textbox").fill("Which day did it arrive?");
  await hers.getByRole("button", { name: "Record" }).click();
  await expect(ada.getByTestId("milestone-5").getByText("You asked for more evidence:")).toBeVisible();
  await expect(ada.getByTestId("milestone-5").getByText("Confirmed by one party")).toBeVisible();
  await noA11yProblems(ada);

  await reload(gus);
  await expect(gus.getByTestId("milestone-5").getByText("Ada Rook needs more evidence:")).toBeVisible();
  await gus.goto("/app/notifications");
  await expect(gus.getByText("The other side needs more evidence", { exact: false })).toBeVisible();

  await gus.goto(`${loan}#terms`, { waitUntil: "networkidle" });
  await openPart(gus, "Terms");
  await gus.getByText("Correct your record of the terms").click();
  const form = gus.getByRole("form", { name: "Correct your terms" });
  await form.getByLabel("Amount lent (£)").fill("24000");
  await form.getByRole("button", { name: "Save my corrected terms" }).click();
  await expect(form.getByText("Say why, in up to 500 characters", { exact: false })).toBeVisible();
  await form.getByLabel("Why it is changing").fill("I counted the fee twice.");
  await form.getByRole("button", { name: "Save my corrected terms" }).click();
  await expect(gus.getByRole("list", { name: "Changes to the terms" })).toContainText("£25,000 to £24,000 (down £1,000)");
  await expect(gus.getByText("Waiting for Ada Rook to record the same terms.")).toBeVisible();
  await noA11yProblems(gus);

  await ada.goto(`${loan}#terms`);
  await reload(ada);
  await expect(ada.getByText("Reason: I counted the fee twice.")).toBeVisible();
  await ada.getByRole("button", { name: "Yes, record the same terms" }).click();
  await expect(ada.getByText("Both recorded the same terms").first()).toBeVisible();

  // Getting ready to repay: only what is left to do.
  await gus.goto("/app/repayments", { waitUntil: "networkidle" });
  await expect(gus.getByRole("list", { name: "Getting ready to repay" })).toContainText("Write how you will repay it");
  await noA11yProblems(gus);

  // Where the money is, with the investor's own labels.
  await ada.goto("/app/lending", { waitUntil: "networkidle" });
  await ada.getByText("Label your loans by project, area and strategy").click();
  const label = ada.getByRole("form", { name: "Label: Weir Cottages (fictional)" });
  await label.getByLabel("Project").fill("Weir");
  await label.getByRole("combobox", { name: "Area" }).selectOption("East Midlands");
  await label.getByRole("button", { name: /^Save label/ }).click();
  await expect(ada.getByRole("region", { name: "Area" })).toContainText("East Midlands");
  await expect(ada.getByRole("region", { name: "Area" })).toContainText("£24,000 100%");
  await noA11yProblems(ada);
  await ada.setViewportSize({ width: 320, height: 700 });
  expect(await ada.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
