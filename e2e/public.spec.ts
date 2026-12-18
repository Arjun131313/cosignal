import { expect, test } from "@playwright/test";

/**
 * These journeys run against a production build started WITHOUT Supabase
 * variables (see playwright.config.ts), which is the "not configured" state.
 */

test("landing page renders with the disclaimer and no return claims", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Private property loans, recorded and confirmed by both sides." })).toBeVisible();
  const disclaimer = page.getByTestId("disclaimer");
  await expect(disclaimer).toContainText("we never hold or move money");
  await expect(disclaimer).toContainText("not guaranteed");
  const body = (await page.locator("body").innerText()).toLowerCase();
  for (const banned of ["guaranteed return", "risk-free", "passive income", "safe investment"]) {
    expect(body).not.toContain(banned);
  }
  await expect(page.locator("html")).toHaveAttribute("lang", "en-GB");
});

test("security headers are sent", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("signed-out visitors to /app are sent to sign-in", async ({ page }) => {
  await page.goto("/app/company");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp%2Fcompany$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
});

test("signed-out visitors to /admin and operator profiles are sent to sign-in", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fadmin$/);
  await page.goto("/operators/00000000-0000-4000-8000-000000000001");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Foperators%2F/);
});

test("signed-out visitors to loan records and messages are sent to sign-in", async ({ page }) => {
  await page.goto("/app/deals");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp%2Fdeals$/);
  await page.goto("/app/deals/new");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp%2Fdeals%2Fnew$/);
  await page.goto("/app/deals/00000000-0000-4000-8000-000000000001/messages");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp%2Fdeals%2F00000000-0000-4000-8000-000000000001%2Fmessages$/);
});

test("sign-up form shows validation errors", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Full name").fill("A");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Please fix the highlighted fields.")).toBeVisible();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await expect(page.getByText("Enter a valid email address, like name@example.com.")).toBeVisible();
  await expect(page.getByText("Use at least 12 characters.")).toBeVisible();
  await expect(page.getByText("Confirm you understand what we do and do not do.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  // Typed values are kept after the error.
  await expect(page.getByLabel("Email")).toHaveValue("not-an-email");
});

test("valid sign-up without Supabase explains that accounts are switched off", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Full name").fill("Alex Tester");
  await page.getByLabel("Email").fill("alex@example.com");
  await page.getByLabel("Password").fill("a long password 123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/Accounts are switched off because Supabase is not configured yet/)).toBeVisible();
});

test("'Supabase not configured' notice appears without environment variables", async ({ page }) => {
  for (const path of ["/", "/sign-in", "/sign-up", "/forgot-password"]) {
    await page.goto(path);
    await expect(page.getByTestId("setup-notice")).toBeVisible();
    await expect(page.getByTestId("setup-notice")).toContainText("Supabase not configured");
  }
});

test("the demo works without an account and follows the two-key rule", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { level: 1, name: "Try a loan record, no account needed" })).toBeVisible();
  const step3 = page.getByTestId("demo-milestone-3");
  await expect(step3.locator("[data-status]")).toHaveAttribute("data-status", "one_party");
  // Acting as the lender, confirm step 3: now both keys are turned.
  await step3.getByRole("button", { name: /^Confirm: Funds transferred independently, as the lender$/ }).click();
  await expect(step3.locator("[data-status]")).toHaveAttribute("data-status", "both");
  await expect(page.getByText("3 of 6 confirmed by both")).toBeVisible();
  // Switch sides and dispute it: a dispute overrides.
  await page.getByText("The operator", { exact: true }).click();
  await step3.getByRole("button", { name: /^Dispute: Funds transferred independently, as the operator$/ }).click();
  await expect(step3.locator("[data-status]")).toHaveAttribute("data-status", "disputed");
  await expect(page.getByRole("complementary", { name: "History" })).toContainText("Operator disputed");
});

test("public marketing pages render with honest copy", async ({ page }) => {
  const pages: [string, string][] = [
    ["/for-operators", "Keep a track record your lenders have confirmed."],
    ["/for-lenders", "Keep a clear record of the loans you have made."],
    ["/pricing", "One flat monthly fee for operators. Free for lenders."],
    ["/sample-profile", "Fernhollow Homes Ltd"],
    ["/discover", "Finding lenders and operators: a preview of what is not live yet"],
  ];
  for (const [path, h1] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
    await expect(page.getByTestId("disclaimer")).toContainText("we never hold or move money");
    const body = (await page.locator("body").innerText()).toLowerCase();
    for (const banned of ["guaranteed return", "risk-free", "passive income", "safe investment", "% return"]) {
      expect(body, `${path} contains "${banned}"`).not.toContain(banned);
    }
  }
});

test("pricing shows free lenders, £40 founding operators and no commission", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: "Lender", exact: true })).toBeVisible();
  await expect(page.getByTestId("price-investor")).toHaveText("Free");
  await expect(page.getByRole("heading", { name: "Founding operator" })).toBeVisible();
  await expect(page.getByTestId("price-founding")).toContainText("£40");
  for (const price of ["£59 a month", "£99 a month", "£149 a month"]) await expect(page.getByText(price)).toBeVisible();
  await expect(page.getByText("Do you take a cut of the loan?")).toBeVisible();
});

test("the sample profile separates confirmed from self-reported and shows its gaps", async ({ page }) => {
  await page.goto("/sample-profile");
  await expect(page.getByText("Sample profile: fictional business, planned feature")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Confirmed by both" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "What this record does not show" })).toBeVisible();
  await expect(page.getByText("3 of 12 loans were entered by the operator only")).toBeVisible();
  await expect(page.getByText("ZZ000042")).toBeVisible();
});

test("signed-out visitors to repayments, reports and the calendar file are sent to sign-in", async ({ page }) => {
  for (const path of ["/app/repayments", "/app/reports", "/app/repayments/calendar.ics"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/sign-in\\?next=${encodeURIComponent(path).replace(/\./g, "\\.")}$`));
  }
});

test("signed-out visitors to track records and shared links are sent to sign-in", async ({ page }) => {
  await page.goto("/app/track-record");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp%2Ftrack-record$/);
  await page.goto("/app/shared/0123456789abcdef0123456789abcdef");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fapp%2Fshared%2F0123456789abcdef0123456789abcdef$/);
});

test("the discovery preview is clearly not live, shows no rates, and sends nothing", async ({ page }) => {
  await page.goto("/discover");
  await expect(page.getByText("Gated: coming soon, not live.")).toBeVisible();
  await page.getByRole("button", { name: "Ask for an introduction (preview only)" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "This preview sends nothing." })).toBeVisible();
  await page.getByText("An operator", { exact: true }).click();
  await expect(page.getByText("Seven-bed HMO conversion")).toBeVisible();
  await expect(page.getByText("Fictional example, not a real raise")).toBeVisible();
  await expect(page.getByText("Any rate is agreed privately and never shown.")).toBeVisible();
  const body = (await page.locator("body").innerText()).toLowerCase();
  for (const banned of ["% a year", "% p.a", "% return", "interest rate:", "yield"]) expect(body).not.toContain(banned);

  // The waiting list asks for consent and, with no database, says nothing was sent.
  await page.getByRole("button", { name: "Tell me if it opens" }).click();
  await expect(page.getByText("Tick the box so we can email you about this.")).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill("someone@example.test");
  await page.getByLabel("A private lender looking for operators").check();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Tell me if it opens" }).click();
  await expect(page.getByText("Your details were not sent anywhere.")).toBeVisible();
});
