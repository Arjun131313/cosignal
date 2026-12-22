import { expect, test } from "@playwright/test";
import { api, authenticatorKeys, person, totp } from "./people";
import { sharedLoan } from "./loan";

test("an operator who forgets their password enters a code, then chooses a new one", async ({ browser }) => {
  const operator = await person(browser, "Rita Reset", { roles: ["operator"] });
  await operator.goto("/app/profile");
  const email = (await operator.getByText(/@example\.test/).innerText()).match(/[^\s:]+@example\.test/)![0];
  const secret = authenticatorKeys.get(operator)!;

  const link = await api("/auth/v1/admin/generate_link", { type: "recovery", email });
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/auth/confirm?type=recovery&token_hash=${link.hashed_token ?? link.properties?.hashed_token}`);
  await expect(page).toHaveURL(/step=verify/);
  await expect(page.getByRole("link", { name: "Change your password" })).toHaveCount(0);
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/update-password$/);
  await page.getByLabel("New password", { exact: true }).fill("Another-fictional-2");
  await page.getByLabel("Repeat new password").fill("Another-fictional-2");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/app$/);

  const again = await (await browser.newContext()).newPage();
  await again.goto("/sign-in", { waitUntil: "networkidle" });
  await again.getByLabel("Email").fill(email);
  await again.getByLabel("Password").fill("Another-fictional-2");
  await again.getByRole("button", { name: "Sign in" }).click();
  await expect(again).toHaveURL(/step=verify/);
});

test("an operator with loans keeps the operator role, and a mistyped year is caught", async ({ browser }) => {
  const [operator, investor] = await Promise.all([person(browser, "Kit Keeper", { roles: ["operator"] }), person(browser, "Lou Lender", { roles: ["investor"] })]);
  const deal = await sharedLoan(operator, investor, "Kept loan (fictional)");

  await investor.goto(deal, { waitUntil: "networkidle" });
  await investor.getByText("Correct your record of the terms").click();
  await investor.getByLabel("Start date").fill("1026-03-03");
  await investor.getByRole("button", { name: "Save my corrected terms" }).click();
  await expect(investor.getByText(/^Check the year/)).toBeVisible();

  // An answer that needs fixing keeps the choice and the note.
  await investor.goto(deal, { waitUntil: "networkidle" });
  const step = investor.getByTestId("milestone-5");
  await step.getByText("Update this milestone").click();
  await step.getByLabel("Dispute").check();
  await step.getByRole("button", { name: "Record" }).click();
  await expect(step.getByText(/^Add a short note/)).toBeVisible();
  await expect(step.getByLabel("Dispute")).toBeChecked();
  await step.getByLabel(/^Note/).fill("The date is wrong (fictional)");
  await step.getByRole("button", { name: "Record" }).click();
  await expect(step.getByText(/^Recorded/)).toBeVisible();
  await expect(step.getByRole("radio", { checked: true })).toHaveCount(1);

  await operator.goto("/app/onboarding", { waitUntil: "networkidle" });
  await operator.locator("input[name=roles][value=investor]").check();
  await operator.locator("input[name=roles][value=operator]").uncheck();
  await operator.getByRole("button", { name: "Save and continue" }).click();
  await expect(operator.getByText(/that role stays on/)).toBeVisible();
  await operator.goto("/app/track-record");
  await expect(operator.getByRole("heading", { level: 1, name: "Your track record" })).toBeVisible();
});
