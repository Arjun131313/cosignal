import { expect, test, type Page } from "@playwright/test";
import { openPart, sharedLoan } from "./loan";
import { isLocal, noA11yProblems, person } from "./people";

test.skip(!isLocal, "local copy not running");

async function record(page: Page, date: string) {
  await page.getByText("Record what secures it").click();
  const form = page.getByRole("form", { name: "What secures this loan" });
  await form.getByRole("checkbox", { name: /^First charge/ }).check();
  await form.getByLabel("Date the charge or debenture was signed").fill(date);
  await form.getByRole("button", { name: "Save" }).click();
}

test("both sides record the security, and see whether a charge from that date is on the register", async ({ browser }) => {
  test.setTimeout(180_000);
  const [frankie, una] = await Promise.all([person(browser, "Frankie Example", { roles: ["operator"] }), person(browser, "Una Lender", { roles: ["investor"] })]);
  const loan = await sharedLoan(frankie, una, "Mill Yard (fictional)", "2026-06-10");
  await openPart(una, "Terms");
  await expect(una.getByTestId("company-record")).toContainText("no company linked here");

  await frankie.goto("/app/company", { waitUntil: "networkidle" });
  await frankie.getByLabel(/company number/i).fill("ZZ000006");
  await frankie.getByRole("button", { name: /check company|look up|check/i }).first().click();
  await expect(frankie.getByTestId("company-result")).toContainText("MAKE BELIEVE CONVERSIONS LTD");
  await expect(frankie.getByText("The operator linked this company")).toBeVisible();

  await una.goto(`${loan}#terms`);
  await una.reload({ waitUntil: "networkidle" });
  await record(una, "2026-06-10");
  await expect(una.getByTestId("security-records")).toContainText("First charge; charge or debenture signed 10 June 2026");
  await expect(una.getByTestId("company-record")).toContainText("Once you have both recorded the same date");

  await frankie.goto(`${loan}#terms`, { waitUntil: "networkidle" });
  await record(frankie, "2026-06-10");
  await expect(frankie.getByText("Both recorded the same", { exact: true })).toBeVisible();
  await noA11yProblems(frankie);
  await expect(frankie.getByRole("list", { name: "Changes to the company record" })).toContainText("The operator linked this company");

  await una.reload();
  const register = una.getByTestId("company-record");
  await expect(register).toContainText("A charge created on 12 June 2026 is on the register");
  await expect(register).toContainText("A name matching the investor's is on it.");
  await expect(register).toContainText("1 other outstanding charge");
  await expect(register).toContainText("fictional test data");
  await expect(una.getByText("Entirely Fictional Lending")).toHaveCount(0);
  await noA11yProblems(una);
});
