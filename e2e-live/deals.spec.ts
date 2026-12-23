import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { openStep } from "./local/loan";

/**
 * Stage 2 journey against a REAL Supabase dev project (opt-in, like live.spec.ts):
 *   LIVE_BASE_URL=http://localhost:3200 LIVE_PASSWORD=... LIVE_SET=7 npx playwright test -c e2e-live deals.spec.ts
 * Needs a fresh, unused set of fictional logins (ivyN / owenN); roles and
 * two-step sign-in are set up during the run. Never run against production.
 */
const PASSWORD = process.env.LIVE_PASSWORD ?? "";
test.skip(!PASSWORD, "LIVE_PASSWORD not set");
test.describe.configure({ mode: "serial" });

const SET = process.env.LIVE_SET ?? "";
const IVY = `ivy${SET}.investor@example.test`;
const OWEN = `owen${SET}.operator@example.test`;
const state: { secret?: string; code?: string; dealUrl?: string; shareUrl?: string } = {};

function base32(s: string): Buffer {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of s.replace(/=+$/, "").toUpperCase()) bits += a.indexOf(c).toString(2).padStart(5, "0");
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}
function totp(secret: string): string {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac("sha1", base32(secret)).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

async function signIn(page: Page, email: string, next = "/app") {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function chooseRole(page: Page, role: "investor" | "operator") {
  await expect(page).toHaveURL(/\/app\/onboarding/);
  await page.locator(`input[name=roles][value=${role}]`).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
}

async function fillTerms(page: Page, t: { amount: string; rate: string; months: string; start: string }) {
  await page.getByLabel("Amount lent (£)").fill(t.amount);
  await page.getByLabel("Interest rate agreed (% a year)").fill(t.rate);
  await page.getByLabel("Term (months)").fill(t.months);
  await page.getByLabel("Start date").fill(t.start);
}

async function recordOnMilestone(page: Page, pos: number, action: string, note?: string) {
  const m = await openStep(page, pos);
  await m.getByRole("radio", { name: action }).check();
  if (note) await m.getByLabel(/^Note/).fill(note);
  await m.getByRole("button", { name: "Record" }).click();
  await expect(page.getByText(/^Recorded: .* The other side can see it now\.$/)).toBeVisible();
}

const TERMS = { amount: "25,000", rate: "9.5", months: "12", start: "2027-03-03" };

test("operator starts a loan record and gets a one-time code", async ({ page }) => {
  await signIn(page, OWEN);
  await chooseRole(page, "operator");
  await expect(page).toHaveURL(/step=enrol/);
  await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
  state.secret = (await page.locator("code").first().innerText()).trim();
  await page.getByLabel("6-digit code").fill(totp(state.secret));
  await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  await expect.poll(async () => !page.url().includes("step=enrol") || (await page.getByText("Two-step sign-in is on").count()) > 0, { timeout: 15_000 }).toBe(true);

  await page.goto("/app/deals");
  await expect(page.getByRole("link", { name: "Loans" })).toBeVisible();
  await page.getByRole("link", { name: "Record a loan" }).click();
  await page.getByLabel("Name for this loan").fill("Bridging loan, ZZ1 Test Street (fictional)");
  await fillTerms(page, TERMS);
  await page.getByRole("button", { name: "Start the record and get a code" }).click();
  const code = (await page.getByTestId("invite-code").innerText()).trim();
  expect(code).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
  state.code = code;
  await page.getByRole("link", { name: "Go to the record" }).click();
  await expect(page.getByText("Waiting for the other party")).toBeVisible();
});

test("investor joins with the code; different terms show as differing until corrected", async ({ page }) => {
  test.skip(!state.code, "needs the code from the previous test");
  await signIn(page, IVY);
  await chooseRole(page, "investor");
  await expect(page).toHaveURL(/\/app(\?.*)?$/);
  await page.goto("/app/deals/join");
  await page.getByLabel("Code from the other party").fill(state.code!.toLowerCase().replace(/-/g, " "));
  await fillTerms(page, { ...TERMS, amount: "20000" });
  await page.getByRole("button", { name: "Join the loan record" }).click();
  await expect(page).toHaveURL(/\/app\/deals\/[0-9a-f-]{36}$/);
  state.dealUrl = new URL(page.url()).pathname;
  await expect(page.getByText("Terms differ")).toBeVisible();
  await expect(page.getByText("The two records differ on: amount.")).toBeVisible();
  await expect(page.getByText("Owen Operator (test)").first()).toBeVisible();

  await page.getByText("Correct your record of the terms").click();
  await page.getByLabel("Amount lent (£)").fill("25000");
  await page.getByRole("button", { name: "Save my corrected terms" }).click();
  await expect(page.getByText("Your terms are updated.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Both recorded the same terms")).toBeVisible();

  await recordOnMilestone(page, 1, "Confirm");
  await page.reload();
  await expect(page.getByTestId("milestone-1").locator("[data-status]")).toHaveAttribute("data-status", "one_party");

  await page.goto(`${state.dealUrl}/messages`);
  await page.getByRole("textbox", { name: "Message" }).fill("Hello Owen, the solicitor has the draft agreement. (Fictional test message.)");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("the solicitor has the draft agreement")).toBeVisible();
});

test("operator confirms (two keys), reports a delay, disputes, and reads the message", async ({ page }) => {
  test.skip(!state.dealUrl || !state.secret, "needs the record from the previous tests");
  await signIn(page, OWEN, state.dealUrl);
  await expect(page).toHaveURL(/step=verify/);
  await page.getByLabel("6-digit code").fill(totp(state.secret!));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(new RegExp(`${state.dealUrl}$`));

  await recordOnMilestone(page, 1, "Confirm");
  await page.reload();
  await expect(page.getByTestId("milestone-1").locator("[data-status]")).toHaveAttribute("data-status", "both");

  await recordOnMilestone(page, 5, "Report a delay", "Solicitor needs two more weeks (fictional).");
  await page.reload();
  await expect(page.getByTestId("milestone-5").locator("[data-status]")).toHaveAttribute("data-status", "delayed");

  await recordOnMilestone(page, 2, "Dispute", "Valuation report not received yet (fictional).");
  await page.reload();
  await expect(page.getByTestId("milestone-2").locator("[data-status]")).toHaveAttribute("data-status", "disputed");
  await expect(page.getByText("Solicitor needs two more weeks (fictional).")).toBeVisible();

  await page.getByRole("link", { name: /Messages/ }).click();
  await expect(page.getByText("the solicitor has the draft agreement")).toBeVisible();
  await expect(page.getByText("Ivy Investor (test)").first()).toBeVisible();

  await page.goto("/app/deals");
  await expect(page.getByText("1 of 10 steps confirmed by both")).toBeVisible();
  await expect(page.getByText("1 disputed")).toBeVisible();
  await expect(page.getByText("1 delayed")).toBeVisible();
});

test("operator sees the loan on their track record and shares it with a link", async ({ page }) => {
  test.skip(!state.dealUrl || !state.secret, "needs the record from the previous tests");
  test.setTimeout(120_000);
  // A fresh 30-second window so the two-step code is not a reused one.
  await page.waitForTimeout(31_000 - (Date.now() % 30_000));
  await signIn(page, OWEN, "/app/track-record");
  await expect(page).toHaveURL(/step=verify/);
  await page.getByLabel("6-digit code").fill(totp(state.secret!));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/app\/track-record$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your track record" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "Bridging loan, ZZ1 Test Street (fictional)" })).toBeVisible();
  await expect(page.getByText(/currently disputes/)).toBeVisible();

  await page.getByLabel("Who is this link for?").fill("Live test viewer (fictional)");
  await page.getByRole("button", { name: "Make a link" }).click();
  const url = (await page.getByTestId("share-url").innerText()).trim();
  expect(url).toMatch(/\/app\/shared\/[0-9a-f]{32}$/);
  state.shareUrl = new URL(url).pathname;
});

test("another member opens the link and sees no loan name; once turned off it stops working", async ({ browser }) => {
  test.skip(!state.shareUrl, "needs the link from the previous test");
  test.setTimeout(120_000);
  const ivy = await browser.newPage();
  await signIn(ivy, IVY, state.shareUrl);
  await expect(ivy).toHaveURL(new RegExp(`${state.shareUrl}$`));
  await expect(ivy.getByText("Shared with you by the operator")).toBeVisible();
  await expect(ivy.getByText(/^Loan started /)).toBeVisible();
  await expect(ivy.getByText("ZZ1 Test Street")).toHaveCount(0);

  const owen = await browser.newPage();
  await owen.waitForTimeout(31_000 - (Date.now() % 30_000));
  await signIn(owen, OWEN, "/app/track-record");
  await owen.getByLabel("6-digit code").fill(totp(state.secret!));
  await owen.getByRole("button", { name: "Continue" }).click();
  await expect(owen.getByText("1 time", { exact: true })).toBeVisible();
  await owen.getByRole("button", { name: "Turn off the link for Live test viewer (fictional)" }).click();
  await expect(owen.getByText(/^Turned off /)).toBeVisible();

  await ivy.reload();
  await expect(ivy.getByText("This link does not work")).toBeVisible();
});

test("the lender sees the loan in repayments, downloads its due date and reads this month's report", async ({ page }) => {
  test.skip(!state.dealUrl, "needs the record from the previous tests");
  await signIn(page, IVY, "/app/repayments");
  await expect(page).toHaveURL(/\/app\/repayments$/);
  await expect(page.getByRole("heading", { level: 1, name: "Repayment dates" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: /Bridging loan, ZZ1 Test Street \(fictional\)/ })).toBeVisible();
  await expect(page.getByText("You lent").first()).toBeVisible();

  const ics = await page.request.get("/app/repayments/calendar.ics");
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  const body = await ics.text();
  expect(body).toContain("BEGIN:VCALENDAR");
  expect(body).toContain("SUMMARY:Repayment due: Bridging loan\\, ZZ1 Test Street (fictional)");
  expect(body).toContain("TRIGGER:-P14D");

  await page.goto("/app/reports");
  await expect(page.getByRole("heading", { level: 1, name: /^Monthly report, / })).toBeVisible();
  await expect(page.getByText(/^The operator confirmed: /).first()).toBeVisible();
  await expect(page.getByText(/^The operator reported a delay: /).first()).toBeVisible();
  await page.getByRole("link", { name: "Report for this loan only" }).first().click();
  await expect(page.getByText(/^For one loan: /)).toBeVisible();
});

test("the lender's dashboard gathers what needs attention, repayments and the record-only note", async ({ page }) => {
  test.skip(!state.dealUrl, "needs the record from the previous tests");
  await signIn(page, IVY, "/app");
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Welcome back, / })).toBeVisible();
  const attention = page.getByRole("region", { name: "What to do next" });
  await expect(attention.getByText("Disputed", { exact: true })).toBeVisible();
  await expect(attention.getByText("Delay reported", { exact: true })).toBeVisible();
  await expect(page.getByText("1 of 10", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Upcoming repayments" }).getByRole("link", { name: /Bridging loan, ZZ1 Test Street \(fictional\)/ })).toBeVisible();
  await expect(page.getByText(/We never hold or move money/)).toBeVisible();
});
