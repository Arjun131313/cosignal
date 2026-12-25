import { expect, type Page } from "@playwright/test";

async function terms(page: Page, start: string) {
  await page.getByLabel("Amount lent (£)").fill("25000");
  await page.getByLabel("Interest rate agreed (% a year)").fill("9.5");
  await page.getByLabel("Term (months)").fill("12");
  await page.getByLabel("Start date").fill(start);
}

/** The operator starts a loan record and the investor joins it with the same terms. Returns its address. */
export async function sharedLoan(operator: Page, investor: Page, title: string, start = "2026-03-03"): Promise<string> {
  await operator.goto("/app/deals/new", { waitUntil: "networkidle" });
  await operator.getByLabel("Name for this loan").fill(title);
  await terms(operator, start);
  await operator.getByRole("button", { name: "Start the record and get a code" }).click();
  const code = (await operator.getByTestId("invite-code").innerText()).trim();
  await investor.goto("/app/deals/join", { waitUntil: "networkidle" });
  await investor.getByLabel("Code from the other party").fill(code);
  await terms(investor, start);
  await investor.getByRole("button", { name: "Join the loan record" }).click();
  await expect(investor).toHaveURL(/\/app\/deals\/[0-9a-f-]{36}$/);
  return new URL(investor.url()).pathname;
}

/** Opens one part of a loan page: Overview, Repayment, Terms, Updates or History. */
export async function openPart(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Parts of this loan" }).getByRole("link", { name }).click();
}

/** Opens the full form for one step, wherever it sits: next, later or finished. */
export async function openStep(page: Page, pos: number) {
  const step = page.getByTestId(`milestone-${pos}`);
  await expect(step).toBeAttached();
  const list = step.locator("xpath=ancestor::details[1]");
  if ((await list.count()) && !(await list.evaluate((d) => (d as HTMLDetailsElement).open))) await list.locator("> summary").click();
  await step.getByText(/^(Update this step|Disagree, ask for evidence or report a delay)$/).click();
  return step;
}
