import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { openStep, sharedLoan } from "./loan";
import { PASSWORD, isLocal, noA11yProblems, person, totp } from "./people";

/** Backup codes, help and complaints, disputed loans and suspending an account, with made-up people on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

let opal: Page, ivor: Page, sue: Page;
let deal = "";
let opalEmail = "";
let codes: string[] = [];

/** Signs in again with the password only, as someone would on a new device. */
async function signInAgain(page: Page) {
  await page.context().clearCookies();
  await page.goto("/sign-in?next=/app", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(opalEmail);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function setUpNewPhone(page: Page) {
  await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
  const secret = (await page.locator("code").first().innerText()).trim();
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

test("three people sign in and two share a loan", async ({ browser }) => {
  test.setTimeout(120_000);
  opal = await person(browser, "Opal Operator", { roles: ["operator"] });
  ivor = await person(browser, "Ivor Investor", { roles: ["investor"] });
  sue = await person(browser, "Sue Staff", { staff: "admin" });
  deal = await sharedLoan(opal, ivor, "Loan with a dispute (fictional)");
});

test("the investor disputes a step and asks staff for help; staff see the record and answer", async () => {
  await ivor.goto(deal, { waitUntil: "networkidle" });
  const m = await openStep(ivor, 5);
  await m.getByLabel("Dispute").check();
  await m.getByRole("textbox").fill("The transfer has not arrived (fictional).");
  await m.getByRole("button", { name: "Record" }).click();
  await expect(ivor.getByText(/^Recorded: .* The other side can see it now\.$/)).toBeVisible();

  await ivor.getByRole("link", { name: "Ask our staff for help with this loan" }).click();
  await expect(ivor.getByLabel("Which loan?")).toHaveValue(deal.split("/").pop()!);
  await ivor.getByRole("textbox", { name: "Your message" }).fill("We do not agree about the transfer (fictional).");
  await ivor.getByRole("button", { name: "Send" }).click();
  await expect(ivor.getByText("Waiting for an answer.")).toBeVisible();
  await noA11yProblems(ivor);

  await sue.goto("/admin/loans");
  await noA11yProblems(sue);
  await expect(sue.getByText("Someone has asked us for help.")).toBeVisible();
  await sue.getByRole("link", { name: "Loan with a dispute (fictional)" }).click();
  await expect(sue.getByText("The transfer has not arrived (fictional).", { exact: false })).toBeVisible();
  await expect(sue.getByText("Operator Opal", { exact: false })).toHaveCount(0);
  await noA11yProblems(sue);

  await sue.goto("/admin/help", { waitUntil: "networkidle" });
  const answer = sue.getByRole("form", { name: /^Answer Ivor Investor, HLP-/ });
  await answer.getByLabel("Your answer").fill("Each of you can add an evidence note to that step (fictional).");
  await answer.getByRole("button", { name: "Send answer" }).click();
  await expect(answer).toHaveCount(0);
  await noA11yProblems(sue);

  await ivor.goto("/app/notifications");
  await ivor.getByRole("link", { name: /answered a question/ }).click();
  await expect(ivor.getByText("Each of you can add an evidence note", { exact: false })).toBeVisible();
  await opal.goto("/app/help");
  await expect(opal.getByText("Nothing yet.")).toBeVisible();
});

test("a member without staff access cannot open the staff pages", async () => {
  for (const path of ["/admin/members", "/admin/loans", "/admin/help", `/admin/loans/${deal.split("/").pop()}`]) {
    await opal.goto(path);
    await expect(opal).toHaveURL(/\/app$/);
  }
});

test("a backup code replaces a lost phone, once", async () => {
  await opal.goto("/app/account/security", { waitUntil: "networkidle" });
  await expect(opal.getByText("You have no backup codes")).toBeVisible();
  await opal.getByRole("button", { name: "Make backup codes" }).click();
  const shown = opal.getByTestId("backup-codes").getByRole("listitem");
  await expect(shown).toHaveCount(8);
  codes = await shown.allInnerTexts();
  await noA11yProblems(opal);

  // The address is on the staff page only, so read it there.
  await sue.goto("/admin/members", { waitUntil: "networkidle" });
  await sue.getByLabel("Name or email address").fill("Opal Op");
  await sue.getByRole("button", { name: "Find" }).click();
  await expect(sue.getByRole("link", { name: "Opal Operator" })).toBeVisible();
  opalEmail = (await sue.locator("li", { hasText: "Opal Operator" }).innerText()).match(/\S+@example\.test/)![0];
  await noA11yProblems(sue);

  await signInAgain(opal);
  await expect(opal).toHaveURL(/step=verify/);
  await opal.getByText("Lost your phone?").click();
  await opal.getByRole("textbox", { name: "Backup code" }).fill("WRONG-CODE");
  await opal.getByRole("button", { name: "Use this code" }).click();
  await expect(opal.getByText("That code is not right, or has been used already.")).toBeVisible();
  await noA11yProblems(opal);
  await opal.getByRole("textbox", { name: "Backup code" }).fill(codes[0]);
  await opal.getByRole("button", { name: "Use this code" }).click();
  await expect(opal.getByText("Your old authenticator app has been removed")).toBeVisible();
  // The code removed the app; it did not open the account.
  await opal.goto("/app/deals");
  await expect(opal).toHaveURL(/step=enrol/);
  await opal.goto("/app/account/security", { waitUntil: "networkidle" });
  await setUpNewPhone(opal);
  await opal.goto("/app/account/security");
  await expect(opal.getByText("You have 7 unused codes.", { exact: false })).toBeVisible();
});

test("staff suspend the operator, who is locked out at once, then open the account again", async () => {
  await sue.getByRole("link", { name: "Opal Operator" }).click();
  await expect(sue.getByRole("heading", { name: "Opal Operator" })).toBeVisible();
  await sue.waitForLoadState("networkidle");
  const member = sue.url();
  await noA11yProblems(sue);
  await sue.getByLabel("Why are you suspending it?").fill("Testing a suspension (fictional).");
  await sue.getByRole("button", { name: "Suspend" }).click();
  await expect(sue.getByText(/^Suspended since/)).toBeVisible();

  for (const path of ["/app", deal, "/app/account/data"]) {
    await opal.goto(path);
    await expect(opal).toHaveURL(/\/account-suspended$/);
  }
  await expect(opal.getByRole("heading", { name: "Your account is suspended" })).toBeVisible();
  // A public page, so the same standard as the public pages in e2e/a11y.spec.ts.
  expect((await new AxeBuilder({ page: opal }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);
  await ivor.goto(deal);
  await expect(ivor.getByRole("heading", { name: "Loan with a dispute (fictional)" })).toBeVisible();
  // The lender is told of the pause, never the reason.
  await expect(ivor.getByText("Our staff have paused the operator's account")).toBeVisible();
  expect(await ivor.content()).not.toContain("Testing a suspension");
  await noA11yProblems(ivor);
  await ivor.goto(`${deal}/messages`);
  await expect(ivor.getByText("so they cannot read messages for now")).toBeVisible();

  await sue.goto(member, { waitUntil: "networkidle" });
  await sue.getByLabel("Why are you lifting it?").fill("Finished testing (fictional).");
  await sue.getByRole("button", { name: "Lift the suspension" }).click();
  await expect(sue.getByText("Account open")).toBeVisible();
  await opal.goto(deal);
  await expect(opal.getByRole("heading", { name: "Loan with a dispute (fictional)" })).toBeVisible();
});

test("the lender hears that the account is open again, and an administrator can read the log", async () => {
  await ivor.goto(deal);
  await expect(ivor.locator("main").getByText("Our staff have paused")).toHaveCount(0);
  await ivor.goto("/app/notifications");
  await expect(ivor.getByText("Our staff paused the account of the other side of one of your loans.", { exact: false })).toBeVisible();
  await expect(ivor.getByText("The other side of one of your loans can use their account again.")).toBeVisible();

  const page = await sue.context().newPage();
  await page.goto("/admin/activity");
  const log = page.getByRole("list", { name: "Activity, newest first" });
  await expect(log.getByText("Testing a suspension (fictional).")).toBeVisible();
  await expect(log.getByText("(staff)", { exact: false }).first()).toBeVisible();
  await noA11yProblems(page);
  await page.getByRole("link", { name: "Everyone" }).click();
  await expect(log.getByRole("link", { name: "a member" }).first()).toBeVisible();
  await expect(log.getByText("Opal Operator")).toHaveCount(0);
  await page.close();
});

test("staff can reset a lost phone when there are no codes", async () => {
  await sue.getByLabel("How did you check who they are?").fill("Pretend video call (fictional).");
  await sue.getByRole("button", { name: "Reset two-step sign-in" }).click();
  await expect(sue.getByText("Two-step sign-in").first().locator("xpath=following-sibling::*")).toHaveText("Off");
  await signInAgain(opal);
  await expect(opal).toHaveURL(/step=enrol/);
  await setUpNewPhone(opal);
});
