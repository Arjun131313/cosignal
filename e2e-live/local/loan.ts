import { expect, type Page } from "@playwright/test";

async function terms(page: Page) {
  await page.getByLabel("Amount lent (£)").fill("25000");
  await page.getByLabel("Interest rate agreed (% a year)").fill("9.5");
  await page.getByLabel("Term (months)").fill("12");
  await page.getByLabel("Start date").fill("2026-03-03");
}

/** The operator starts a loan record and the investor joins it with the same terms. Returns its address. */
export async function sharedLoan(operator: Page, investor: Page, title: string): Promise<string> {
  await operator.goto("/app/deals/new", { waitUntil: "networkidle" });
  await operator.getByLabel("Name for this loan").fill(title);
  await terms(operator);
  await operator.getByRole("button", { name: "Start the record and get a code" }).click();
  const code = (await operator.getByTestId("invite-code").innerText()).trim();
  await investor.goto("/app/deals/join", { waitUntil: "networkidle" });
  await investor.getByLabel("Code from the other party").fill(code);
  await terms(investor);
  await investor.getByRole("button", { name: "Join the loan record" }).click();
  await expect(investor).toHaveURL(/\/app\/deals\/[0-9a-f-]{36}$/);
  return new URL(investor.url()).pathname;
}
