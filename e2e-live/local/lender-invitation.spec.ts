import { expect, test, type Page } from "@playwright/test";
import { openPart } from "./loan";
import { isLocal, noA11yProblems, PASSWORD, person } from "./people";

test.skip(!isLocal, "local copy not running");

async function terms(page: Page) {
  await page.getByLabel("Amount lent (£)").fill("25000");
  await page.getByLabel("Interest rate agreed (% a year)").fill("9.5");
  await page.getByLabel("Term (months)").fill("12");
  await page.getByLabel("Start date").fill("2026-03-03");
}

async function invite(operator: Page, title: string) {
  await operator.goto("/app/deals/new", { waitUntil: "networkidle" });
  await operator.getByLabel("Name for this loan").fill(title);
  await terms(operator);
  await operator.getByRole("button", { name: "Start the record and get a code" }).click();
  await expect(operator.getByRole("button", { name: "Copy the invitation" })).toBeVisible();
  return (await operator.getByTestId("invite-code").innerText()).trim();
}

async function openAccount(page: Page, code: string, name: string) {
  await page.goto(`/invitation#${code}`, { waitUntil: "networkidle" });
  await expect(page.getByText(code)).toBeVisible(); // e2e/a11y.spec.ts checks this page
  await page.getByRole("link", { name: "Create a free account" }).click();
  await expect(page.getByLabel("Invitation code")).toHaveValue(code);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(`${name.toLowerCase().replace(" ", ".")}.${Date.now()}@example.test`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/Check your email/)).toBeVisible();
  await page.goto("/app/start"); // the local copy confirms addresses by itself
}

test("one link opens the lender's account and takes them to the loan", async ({ browser }) => {
  test.setTimeout(120_000);
  const olga = await person(browser, "Olga Builder", { roles: ["operator"] });
  const code = await invite(olga, "Terrace refurbishment");
  await noA11yProblems(olga);

  const lena = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await openAccount(lena, code, "Lena Lender");
  await expect(lena.getByText("From Olga Builder.")).toBeVisible();
  await noA11yProblems(lena);
  await lena.getByRole("link", { name: /Add your side/ }).click();
  await expect(lena.getByRole("heading", { level: 1, name: "Terrace refurbishment" })).toBeVisible();
  await noA11yProblems(lena);
  await terms(lena);
  await lena.getByRole("button", { name: "Record my side" }).click();
  await openPart(lena, "Terms");
  await expect(lena.getByText("Both recorded the same terms")).toBeVisible();

  // The code is spent: a second person cannot use it.
  const other = await (await browser.newContext()).newPage();
  await other.goto(`/sign-up?as=investor#${code}`, { waitUntil: "networkidle" });
  await other.getByLabel("Full name").fill("Second Person");
  await other.getByLabel("Email").fill(`second.${Date.now()}@example.test`);
  await other.getByLabel("Password").fill(PASSWORD);
  await other.getByRole("checkbox").check();
  await other.getByRole("button", { name: "Create account" }).click();
  await expect(other.getByText(/That code is not valid/)).toBeVisible();

  const staff = await person(browser, "Stan Staff", { staff: "admin" });
  await staff.goto("/admin/invites");
  await expect(staff.getByRole("listitem").filter({ hasText: "sent by Olga Builder" })).toContainText("Joined");
});

test("a lender who does not recognise the loan can say so, and a member can use the same link", async ({ browser }) => {
  test.setTimeout(120_000);
  const oren = await person(browser, "Oren Builder", { roles: ["operator"] });
  const wrong = await invite(oren, "Sent to the wrong person");
  const wes = await (await browser.newContext()).newPage();
  await openAccount(wes, wrong, "Wes Wrong");
  await wes.getByRole("link", { name: /Add your side/ }).click();
  await wes.getByRole("button", { name: "I do not recognise this loan" }).click();
  await expect(wes.getByText("No loan records yet")).toBeVisible();
  await oren.goto("/app/deals");
  await expect(oren.getByRole("listitem").filter({ hasText: "Sent to the wrong person" })).toContainText("Withdrawn");

  const second = await invite(oren, "Garage conversion");
  const mia = await person(browser, "Mia Member", { roles: ["investor"] });
  await mia.goto(`/invitation#${second}`, { waitUntil: "networkidle" });
  await mia.getByRole("link", { name: "I already have an account" }).click();
  await expect(mia.getByLabel("Code from the other party")).toHaveValue(second);
  await terms(mia);
  await mia.getByRole("button", { name: "Join the loan record" }).click();
  await openPart(mia, "Terms");
  await expect(mia.getByText("Both recorded the same terms")).toBeVisible();
});
