import { expect, test } from "@playwright/test";

/**
 * These journeys run against a production build started WITHOUT Supabase
 * variables (see playwright.config.ts), which is the "not configured" state.
 */

test("landing page renders with the disclaimer and no return claims", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "A track record both sides have signed off." })).toBeVisible();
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
