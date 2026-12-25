import { createHash, randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { PASSWORD, api, authenticatorKeys, insert, noA11yProblems, person, totp } from "./people";
import { openPart, openStep, sharedLoan } from "./loan";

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

test("somebody whose first link was lost can ask for another, and the answer is the same for every address", async ({ page }) => {
  await page.goto("/auth/confirm?type=signup&token_hash=not-a-real-one&next=/app/start");
  await expect(page.getByText("That link did not work")).toBeVisible();
  await page.getByRole("link", { name: "ask for a new link" }).click();
  await expect(page).toHaveURL(/\/confirm-email$/);
  await noA11yProblems(page);
  const code = randomBytes(8).toString("hex").toUpperCase();
  await insert("beta_invites", { code_hash: createHash("sha256").update(code).digest("hex"), label: "Una Unconfirmed", side: "investor" });
  const waiting = `una.${Date.now()}@example.test`;
  await api("/auth/v1/admin/users", { email: waiting, password: PASSWORD, email_confirm: false, user_metadata: { full_name: "Una Unconfirmed", invite_code: code } });
  const answers: string[] = [];
  // The local copy sends no email. What is checked is that the page never says which address has an account.
  for (const email of [waiting, waiting, "nobody@example.test"]) {
    await page.goto("/confirm-email", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send a new link" }).click();
    await expect(page.getByText("If an account is waiting", { exact: false })).toBeVisible();
    answers.push(await page.locator("main").innerText());
  }
  expect(new Set(answers).size).toBe(1);
});

test("an operator with loans keeps the operator role, and a mistyped year is caught", async ({ browser }) => {
  const [operator, investor] = await Promise.all([person(browser, "Kit Keeper", { roles: ["operator"] }), person(browser, "Lou Lender", { roles: ["investor"] })]);
  const deal = await sharedLoan(operator, investor, "Kept loan (fictional)");

  await investor.goto(deal, { waitUntil: "networkidle" });
  await openPart(investor, "Terms");
  await investor.getByText("Correct your record of the terms").click();
  await investor.getByLabel("Start date").fill("1026-03-03");
  await investor.getByRole("button", { name: "Save my corrected terms" }).click();
  await expect(investor.getByText(/^Check the year/)).toBeVisible();

  // An answer that needs fixing keeps the choice and the note.
  await investor.goto(deal, { waitUntil: "networkidle" });
  const step = await openStep(investor, 5);
  await step.getByLabel("Dispute").check();
  await step.getByRole("button", { name: "Record" }).click();
  await expect(step.getByText(/^Add a short note/)).toBeVisible();
  await expect(step.getByLabel("Dispute")).toBeChecked();
  await step.getByLabel(/^Note/).fill("The date is wrong (fictional)");
  await step.getByRole("button", { name: "Record" }).click();
  await expect(investor.getByText(/^Recorded: /)).toBeVisible();
  await expect(step.locator("input[type=radio]:checked")).toHaveCount(1);

  await operator.goto("/app/onboarding", { waitUntil: "networkidle" });
  await operator.locator("input[name=roles][value=investor]").check();
  await operator.locator("input[name=roles][value=operator]").uncheck();
  await operator.getByRole("button", { name: "Save and continue" }).click();
  await expect(operator.getByText(/that role stays on/)).toBeVisible();
  await operator.goto("/app/track-record");
  await expect(operator.getByRole("heading", { level: 1, name: "Your track record" })).toBeVisible();
});

test("a lost code is replaced, a step out of order is questioned, and a new name is shown to the other side", async ({ browser }) => {
  const [operator, investor] = await Promise.all([person(browser, "Nell Newname", { roles: ["operator"] }), person(browser, "Ivo Investor", { roles: ["investor"] })]);
  const terms = async (page: typeof operator) => {
    await page.getByLabel("Amount lent (£)").fill("25000");
    await page.getByLabel("Interest rate agreed (% a year)").fill("9.5");
    await page.getByLabel("Term (months)").fill("12");
    await page.getByLabel("Start date").fill("2026-03-03");
  };
  await operator.goto("/app/deals/new", { waitUntil: "networkidle" });
  await operator.getByLabel("Name for this loan").fill("Lost code loan (fictional)");
  await terms(operator);
  await operator.getByRole("button", { name: "Start the record and get a code" }).click();
  const lost = (await operator.getByTestId("invite-code").innerText()).trim();
  await operator.getByRole("link", { name: "Go to the record" }).click();

  // Withdrawing takes two presses; the first only explains.
  await expect(operator.getByRole("button", { name: "Yes, withdraw it" })).toBeHidden();
  await operator.getByText("Withdraw this record", { exact: true }).click();
  await expect(operator.getByRole("button", { name: "Yes, withdraw it" })).toBeVisible();

  await operator.getByRole("button", { name: "Make a new code" }).click();
  await expect(operator.getByText(/^New code made/)).toBeVisible();
  // Next.js keeps the page before this one hidden in the document, old code included.
  const code = (await operator.getByTestId("invite-code").filter({ visible: true }).innerText()).trim();
  expect(code).not.toBe(lost);
  await noA11yProblems(operator);

  await investor.goto("/app/deals/join", { waitUntil: "networkidle" });
  await investor.getByLabel("Code from the other party").fill(lost);
  await terms(investor);
  await investor.getByRole("button", { name: "Join the loan record" }).click();
  await expect(investor.getByText(/That code is not valid/)).toBeVisible();
  await investor.getByLabel("Code from the other party").fill(code);
  await investor.getByRole("button", { name: "Join the loan record" }).click();
  await expect(investor).toHaveURL(/\/app\/deals\/[0-9a-f-]{36}$/);
  const deal = new URL(investor.url()).pathname;

  const step = await openStep(investor, 3);
  await expect(step.getByText(/You have not confirmed steps 1 and 2\./)).toBeVisible();
  await step.getByLabel("Report a delay").check();
  await expect(step.getByText(/You have not confirmed/)).toHaveCount(0);

  await operator.goto("/app/profile", { waitUntil: "networkidle" });
  await operator.getByLabel("Full name").fill("Nora Different");
  await operator.getByRole("button", { name: /^Save/ }).first().click();
  await expect(operator.getByText(/saved/i).first()).toBeVisible();
  await investor.goto("/app/notifications");
  await investor.getByRole("link", { name: /changed the name on their account/ }).click();
  await expect(investor).toHaveURL(new RegExp(deal));
  await expect(investor.getByText(/it changed from Nell Newname to Nora Different/)).toBeVisible();
  await noA11yProblems(investor);
});
