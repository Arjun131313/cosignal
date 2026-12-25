import { expect, test, type Page } from "@playwright/test";
import { approveTestLogins, isLocal, noA11yProblems, PASSWORD, person } from "./people";

test.skip(!isLocal, "local copy not running");

async function fillLoan(page: Page, i: number, loan: { title: string; amount: string; start: string; due: string; repaid?: string }) {
  const row = page.getByTestId("past-loan-row").nth(i);
  await row.getByLabel("Name for this loan").fill(loan.title);
  await row.getByLabel("Amount (£)").fill(loan.amount);
  await row.getByLabel("Start date").fill(loan.start);
  await row.getByLabel("Date it was due back").fill(loan.due);
  await row.getByLabel(loan.repaid ? "Repaid in full" : "Not repaid in full", { exact: true }).check();
  if (loan.repaid) await row.getByLabel("Date it was repaid").fill(loan.repaid);
}

test("an operator brings in past loans, and the lender's own answers decide what shows", async ({ browser }) => {
  test.setTimeout(150_000);
  const pat = await person(browser, "Pat Rowan", { roles: ["operator"], sandbox: true });
  await pat.goto("/app/track-record");
  await pat.getByRole("link", { name: "Add past loans" }).click();
  await expect(pat.getByRole("heading", { level: 1, name: "Add past loans" })).toBeVisible();
  await pat.getByLabel("Which lender is this?").fill("G from the mill");
  await pat.getByRole("button", { name: "Add another loan" }).click();
  await fillLoan(pat, 0, { title: "Mill flats, phase one", amount: "21,000", start: "2024-01-10", due: "2025-01-10", repaid: "2025-01-05" });
  await fillLoan(pat, 1, { title: "Mill flats, phase two", amount: "40000", start: "2024-03-10", due: "2025-03-10", repaid: "2023-03-01" });
  await pat.getByRole("button", { name: "Add and get an invitation" }).click();
  await expect(pat.getByText("This is before the loan started.")).toBeVisible();
  const second = pat.getByTestId("past-loan-row").nth(1);
  await expect(second.getByLabel("Name for this loan")).toHaveValue("Mill flats, phase two"); // nothing typed is lost
  await expect(second.getByLabel("Repaid in full", { exact: true })).toBeChecked();
  await second.getByLabel("Date it was repaid").fill("2025-03-01");
  await noA11yProblems(pat);
  await pat.getByRole("button", { name: "Add and get an invitation" }).click();
  const code = (await pat.getByTestId("invite-code").innerText()).trim();
  await pat.getByRole("link", { name: "See your past loans" }).click();
  await expect(pat.getByText("Self-reported", { exact: true })).toHaveCount(2);
  await noA11yProblems(pat);

  // The lender opens an account with the same link, on a phone.
  const gil = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await gil.goto(`/invitation/past-loans#${code}`, { waitUntil: "networkidle" });
  await gil.getByRole("link", { name: "Create a free account" }).click();
  await gil.getByLabel("Full name").fill("Gil Marsh");
  await gil.getByLabel("Email").fill(`gil.${Date.now()}@example.test`);
  await gil.getByLabel("Password").fill(PASSWORD);
  await gil.getByRole("checkbox").check();
  await gil.getByRole("button", { name: "Create account" }).click();
  await expect(gil.getByText(/Check your email/)).toBeVisible();
  await gil.goto("/app/start");
  await expect(gil.getByText("2 past loans need your answer")).toBeVisible();
  await gil.getByRole("link", { name: "Answer now" }).click();
  await expect(gil.getByRole("heading", { name: "Loans to Pat Rowan" })).toBeVisible();
  await expect(gil.getByText("Operator:")).toHaveCount(0); // asked before being told
  await expect(gil.getByText("G from the mill")).toHaveCount(0);
  await noA11yProblems(gil);
  const one = gil.getByRole("listitem").filter({ hasText: "phase one" });
  await one.getByLabel("Repaid in full", { exact: true }).check();
  await one.getByLabel("Date it was repaid").fill("2025-01-12");
  await one.getByRole("button", { name: "Record my answer" }).click();
  await expect(one.getByText("Both say the same, afterwards")).toBeVisible();
  await expect(one.getByText("Repaid late")).toBeVisible(); // the lender's date decides
  const two = gil.getByRole("listitem").filter({ hasText: "phase two" });
  await two.getByLabel("Not repaid in full").check();
  await two.getByRole("button", { name: "Record my answer" }).click();
  await expect(two.getByText("Answers differ")).toBeVisible();

  // Now it stays, and it shows on the track record apart from loan records.
  await pat.goto("/app/past-loans");
  await expect(pat.getByText("Gil Marsh has opened these.")).toBeVisible();
  await expect(pat.getByRole("button", { name: /Take them out/ })).toHaveCount(0);
  await pat.goto("/app/track-record");
  await expect(pat.getByText("1 of 2 have the same answer from both sides: 0 repaid by the due date, 1 repaid late, 0 not repaid in full.")).toBeVisible();
  await expect(pat.getByText("No loans recorded yet")).toBeVisible();
  await noA11yProblems(pat);

  // Someone with the private link sees rounded amounts, months and no names.
  await pat.getByLabel("Who is this link for?").fill("Broker");
  await pat.getByRole("button", { name: "Make a link" }).click();
  const link = await pat.getByTestId("share-url").innerText();
  const reader = await person(browser, "Rae Reader", { roles: ["investor"], sandbox: true });
  // A link on its own opens nothing for someone we have not approved.
  await reader.goto(new URL(link.trim()).pathname);
  await expect(reader.getByText("For approved members")).toBeVisible();
  await expect(reader.locator("main").getByText("Pat Rowan")).toHaveCount(0);
  approveTestLogins("Rae Reader", "Pat Rowan");
  await reader.goto(new URL(link.trim()).pathname);
  const past = reader.getByRole("region", { name: "Past loans" });
  await expect(reader.getByRole("heading", { level: 1, name: "Pat Rowan" })).toBeVisible();
  await expect(past.getByText("£20,000")).toBeVisible();
  await expect(past.getByText("January 2024")).toBeVisible();
  await expect(reader.getByText("Gil Marsh")).toHaveCount(0);
  await expect(reader.getByText(/phase one/)).toHaveCount(0);
  await noA11yProblems(reader);
});

test("staff look at past loans between people who may be connected", async ({ browser }) => {
  test.setTimeout(120_000);
  const tom = await person(browser, "Tom Hartwell", { roles: ["operator"] });
  await tom.goto("/app/past-loans/new", { waitUntil: "networkidle" });
  await tom.getByLabel("Which lender is this?").fill("Family");
  await fillLoan(tom, 0, { title: "Coach house", amount: "15000", start: "2024-01-10", due: "2025-01-10", repaid: "2025-01-10" });
  await tom.getByRole("button", { name: "Add and get an invitation" }).click();
  const code = (await tom.getByTestId("invite-code").innerText()).trim();
  const una = await person(browser, "Una Hartwell", { roles: ["investor"] });
  await una.goto(`/invitation/past-loans#${code}`, { waitUntil: "networkidle" });
  await una.getByRole("link", { name: "I already have an account" }).click();
  await expect(una.getByLabel("Code from the operator")).toHaveValue(code);
  await una.getByRole("button", { name: "See the loans" }).click();
  await una.getByLabel("Repaid in full", { exact: true }).check();
  await una.getByLabel("Date it was repaid").fill("2025-01-10");
  await una.getByRole("button", { name: "Record my answer" }).click();
  await expect(una.getByText("Under review", { exact: true })).toBeVisible();

  const staff = await person(browser, "Sid Staff", { staff: "admin" });
  await staff.goto("/admin/integrity");
  await staff.getByLabel("Reason (kept permanently)").last().fill("Checked: different families.");
  await noA11yProblems(staff);
  await staff.getByRole("button", { name: "Clear: no concern after review" }).last().click();
  await expect(staff.getByText(/Checked: different families/)).toBeVisible();
  await una.reload();
  await expect(una.getByText("Both say the same, afterwards")).toBeVisible();
});
