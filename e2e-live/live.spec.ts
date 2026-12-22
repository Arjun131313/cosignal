import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

/**
 * Journeys against a REAL Supabase dev project. Opt-in only:
 *   LIVE_BASE_URL=http://localhost:3200 LIVE_PASSWORD=... LIVE_SET=2 LIVE_OPERATOR_ID=... npx playwright test -c e2e-live
 * Uses fictional test logins created in the dev project. Never run against production.
 */
const PASSWORD = process.env.LIVE_PASSWORD ?? "";
test.skip(!PASSWORD, "LIVE_PASSWORD not set");
test.describe.configure({ mode: "serial" });

// Each set of fictional logins can be used once (roles and two-step sign-in are
// set up during the run). LIVE_SET picks the set: "" -> ivy, "2" -> ivy2, ...
const SET = process.env.LIVE_SET ?? "";
const IVY = `ivy${SET}.investor@example.test`;
const OWEN = `owen${SET}.operator@example.test`;
const SAM = `sam${SET}.staff@example.test`;
const OWEN_ID = process.env.LIVE_OPERATOR_ID ?? "aaaaaaaa-0000-4000-8000-000000000002";
const secrets: Record<string, string> = {};

function base32(s: string): Buffer {
  const a = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of s.replace(/=+$/, "").toUpperCase()) bits += a.indexOf(c).toString(2).padStart(5, "0");
  const out = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}
function totp(secret: string, offset = 0): string {
  const counter = Math.floor(Date.now() / 30000) + offset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac("sha1", base32(secret)).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString();
  return n.padStart(6, "0");
}

async function signIn(page: Page, email: string, next = "/app") {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function enrolMfa(page: Page, who: string) {
  await expect(page).toHaveURL(/\/app\/account\/security\?step=enrol/);
  await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
  const secret = (await page.locator("code").first().innerText()).trim();
  secrets[who] = secret;
  await page.getByLabel("6-digit code").fill(totp(secret));
  await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
  // Success either shows the "on" badge or moves straight on to where the member was going.
  await expect
    .poll(async () => !page.url().includes("step=enrol") || (await page.getByText("Two-step sign-in is on").count()) > 0, { timeout: 15_000 })
    .toBe(true);
}

test("signed-out visitor is sent to sign-in", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp/);
});

test("wrong password is refused", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(IVY);
  await page.getByLabel("Password").fill("Wrongpassword123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.locator("form[aria-label='Sign in']")).toBeVisible();
});

test("investor: sign in, choose role, edit profile, blocked from admin", async ({ page }) => {
  await signIn(page, IVY);
  await expect(page).toHaveURL(/\/app\/onboarding/);
  await page.getByRole("checkbox").first().waitFor();
  await page.locator("input[name=roles][value=investor]").check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(/\/app\/start$/);
  await page.goto("/app/profile");
  await page.getByLabel("Town or city").fill("Leeds");
  await page.getByRole("button", { name: "Save profile" }).click();
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByLabel("Town or city")).toHaveValue("Leeds");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/app(\?.*)?$/);
});

test("operator: choosing operator forces two-step sign-in enrolment", async ({ page }) => {
  await signIn(page, OWEN);
  await expect(page).toHaveURL(/\/app\/onboarding/);
  await page.locator("input[name=roles][value=operator]").check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await enrolMfa(page, "owen");
  await page.goto("/app");
  await expect(page).toHaveURL(/\/app(\?.*)?$/);
  await page.goto("/app/profile");
  await page.getByLabel("Town or city").fill("Manchester");
  await page.getByLabel("About you").fill("Fictional test operator.");
  await page.getByRole("button", { name: "Save profile" }).click();
  await page.waitForTimeout(1500);
  await page.goto("/app/company");
  await page.getByLabel("Company number").fill("ZZ000001");
  await page.getByRole("button", { name: "Check company" }).click();
  if (process.env.LIVE_EXPECT_SERVER_KEY === "1") {
    await expect(page.getByText("Company record read from fictional test data.")).toBeVisible();
    await expect(page.getByText("FICTIONAL HARBOURSIDE HOMES LTD").first()).toBeVisible();
  } else {
    await expect(page.getByText("the server key is missing")).toBeVisible();
  }
});

test("operator: next sign-in asks for a code, a wrong code is refused", async ({ page }) => {
  test.skip(!secrets.owen, "needs enrolment from previous test");
  await signIn(page, OWEN);
  await expect(page).toHaveURL(/step=verify/);
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForTimeout(1500);
  await page.goto("/app");
  await expect(page).toHaveURL(/step=verify/);
  await page.getByLabel("6-digit code").fill(totp(secrets.owen));
  await page.getByRole("button", { name: "Continue" }).click();
  // A correct code finishes sign-in and returns the member to where they were going.
  await expect(page).toHaveURL(/\/app(\?.*)?$/);
});

test("staff: admin page needs two-step sign-in, then opens", async ({ page }) => {
  await signIn(page, SAM, "/admin");
  await enrolMfa(page, "sam");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/admin$/);
});

test("investor sees the operator's public profile but no private fields", async ({ page }) => {
  await signIn(page, IVY);
  await expect(page).toHaveURL(/\/app(\?.*)?$/);
  await page.goto(`/operators/${OWEN_ID}`);
  await expect(page.getByText("Owen Operator (test)").first()).toBeVisible();
  await expect(page.getByText("Manchester").first()).toBeVisible();
  await expect(page.getByText(OWEN)).toHaveCount(0);
  if (process.env.LIVE_EXPECT_SERVER_KEY === "1") {
    await expect(page.getByText("FICTIONAL HARBOURSIDE HOMES LTD").first()).toBeVisible();
  }
});
