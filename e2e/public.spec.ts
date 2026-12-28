import { expect, test } from "@playwright/test";

/**
 * These journeys run against a production build started WITHOUT Supabase
 * variables (see playwright.config.ts), which is the "not configured" state.
 */

test("landing page renders with the disclaimer and no return claims", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Connect with trusted property operators." })).toBeVisible();
  await expect(page.getByTestId("demo-banner")).toContainText("Demo");
  await expect(page.getByTestId("demo-banner")).toContainText(/fictional/i);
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

test("sign-up starts by asking which side you are on, and offers every other way in", async ({ page }) => {
  await page.goto("/sign-up");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: /I am a property operator/ })).toBeVisible();
  await expect(main.getByRole("link", { name: "Accept it" })).toHaveAttribute("href", "/join");
  await expect(main.getByRole("link", { name: "Add your side of the loan" })).toHaveAttribute("href", "/invitation");
  await expect(main.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  await main.getByRole("link", { name: /I am an investor/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Create your investor account" })).toBeVisible();
  await page.getByLabel("Password").fill("a long password 123");
  await page.getByRole("button", { name: "Show what you typed" }).click();
  await expect(page.getByLabel("Password")).toHaveAttribute("type", "text");
});

test("sign-up form shows validation errors", async ({ page }) => {
  await page.goto("/sign-up?as=investor");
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
  await page.goto("/sign-up?as=operator");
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

test("the homepage asks which side you are on and sends you to the right page", async ({ page }) => {
  for (const [name, path] of [["I am an investor", "/for-lenders"], ["I am a property operator", "/for-operators"]] as const) {
    await page.goto("/");
    await expect(page.getByRole("link", { name })).toBeInViewport();
    await page.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }
});

test("the demo page offers both sides first, and every link on it works", async ({ page, request }) => {
  await page.goto("/demo");
  await expect(page.getByRole("heading", { level: 1, name: "Look around, no account needed" })).toBeVisible();
  const links = page.getByRole("main").getByRole("link");
  await expect(links.nth(0)).toHaveAttribute("href", "/demo/investor");
  await expect(links.nth(1)).toHaveAttribute("href", "/demo/operator");
  for (const l of await links.all()) expect((await request.get((await l.getAttribute("href"))!)).status()).toBe(200);
});

test("a question on the support page opens when it is linked to", async ({ page }) => {
  await page.goto("/support");
  await expect(page.locator("#delete")).toBeHidden();
  await page.getByText("Can I delete my account?").click();
  await expect(page.locator("#delete")).toBeVisible();
});

test("help can be searched, and a link to one answer opens it", async ({ page }) => {
  await page.goto("/support", { waitUntil: "networkidle" });
  await page.getByLabel("Search help").fill("backup codes");
  await page.getByRole("heading", { name: "I cannot sign in" }).click();
  await expect(page.locator("#sign-in")).toContainText("backup codes");
  await page.getByLabel("Search help").fill("zebra");
  await expect(page.getByText("No answer matches that.")).toBeVisible();
  await page.goto("/risks");
  await page.goto("/support#delete");
  await expect(page.locator("#delete")).toBeVisible();
});

test("the status page says what is not connected instead of guessing", async ({ page }) => {
  await page.goto("/status");
  await expect(page.getByText("Not connected on this copy of the site").first()).toBeVisible();
});

test("search engines are asked to stay away until the site is public", async ({ page, request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("<loc>");
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("the demo works without an account and counts a step only when both sides confirm", async ({ page }) => {
  await page.goto("/demo/loan");
  await expect(page.getByRole("heading", { level: 1, name: "Try a loan record, no account needed" })).toBeVisible();
  const step4 = page.getByTestId("demo-milestone-4");
  await expect(step4.locator("[data-status]")).toHaveAttribute("data-status", "one_party");
  // Acting as the investor, confirm step 4: now both keys are turned.
  await step4.getByRole("button", { name: /^Confirm: Works started, as the investor$/ }).click();
  await expect(step4.locator("[data-status]")).toHaveAttribute("data-status", "both");
  await expect(page.getByText("4 of 6 confirmed by both")).toBeVisible();
  // Switch sides and dispute it: a dispute overrides.
  await page.getByText("The operator", { exact: true }).click();
  await step4.getByRole("button", { name: /^Dispute: Works started, as the operator$/ }).click();
  await expect(step4.locator("[data-status]")).toHaveAttribute("data-status", "disputed");
  await expect(page.getByRole("complementary", { name: "History" })).toContainText("Operator disputed");
});

test("public marketing pages render with honest copy", async ({ page }) => {
  const pages: [string, string][] = [
    ["/for-operators", "Show private investors a track record they can check."],
    ["/for-lenders", "Find property operators and check their records."],
    ["/pricing", "One flat monthly fee for operators. Free for capital investors."],
    ["/sample-profile", "Fernhollow Homes Ltd"],
    ["/marketplace", "Find the people behind the projects"],
    ["/marketplace/operators/fernhollow", "Fernhollow Homes Ltd"],
    ["/marketplace/developments/sneinton-seven-bed-hmo", "Seven-bed HMO conversion"],
    ["/demo/investor", "Investor dashboard"],
    ["/demo/operator", "Operator dashboard"],
  ];
  for (const [path, h1] of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
    await expect(page.getByTestId("disclaimer")).toContainText("we never hold or move money");
    await expect(page.getByTestId("demo-banner")).toBeVisible();
    const body = (await page.locator("body").innerText()).toLowerCase();
    for (const banned of ["guaranteed return", "risk-free", "passive income", "safe investment", "% return", "% a year", "% p.a", "interest rate:", "yield", "coming soon, if lawful", "only records loans agreed elsewhere"]) {
      expect(body, `${path} contains "${banned}"`).not.toContain(banned);
    }
  }
});

test("pricing shows free capital investors, £40 founding operators and no commission", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: "Capital investor", exact: true })).toBeVisible();
  await expect(page.getByTestId("price-investor")).toHaveText("Free");
  await expect(page.getByRole("heading", { name: "Founding operator" })).toBeVisible();
  await expect(page.getByTestId("price-founding")).toContainText("£40");
  await expect(page.getByTestId("trial-founding")).toContainText("7 days free, then £40 a month. Cancel at any time. Trials start when billing opens.");
  await expect(page.getByTestId("trial-investor")).toHaveCount(0);
  for (const id of ["standard", "professional", "business"]) await expect(page.getByTestId(`price-${id}`)).toBeVisible();
  await expect(page.getByTestId("price-standard")).toContainText("£59");
  await expect(page.getByTestId("price-professional")).toContainText("£99");
  await expect(page.getByTestId("price-business")).toContainText("£149");
  await expect(page.getByText("Do you take a cut of the money raised?")).toBeVisible();
  // Only the two plans that can be joined today have a button.
  await expect(page.getByRole("main").getByRole("link", { name: "Join with an invitation" })).toHaveCount(2);
});

test("every way in says an invitation is needed before sign-up", async ({ page }) => {
  for (const path of ["/for-operators", "/for-lenders", "/pricing", "/sign-up"]) {
    await page.goto(path);
    await expect(page.getByText("you need an invitation code").first()).toBeVisible();
  }
});

test("the homepage says what works today and what does not", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "What you can do today" })).toBeVisible();
  await expect(page.getByText("We do not introduce people to each other yet")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/demo$/);
});

test("phones see six results first and can show the rest", async ({ page }) => {
  await page.goto("/marketplace?tab=developments");
  const cards = page.getByRole("region", { name: "Results" }).locator("li:visible").filter({ has: page.locator('a[href^="/marketplace/developments/"]') });
  const small = (page.viewportSize()?.width ?? 1280) < 640;
  await expect(cards).toHaveCount(small ? 6 : 17);
  if (!small) return;
  await expect(async () => {
    await page.getByRole("button", { name: "Show all 17 developments" }).click();
    await expect(cards).toHaveCount(17, { timeout: 1000 });
  }).toPass();
});

test("a shared link carries a preview picture", async ({ page, request }) => {
  await page.goto("/");
  const image = await page.locator('meta[property="og:image"]').first().getAttribute("content");
  expect(image).toContain("opengraph-image");
  const res = await request.get(new URL(image!).pathname);
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-type"]).toContain("image/png");
});

test("the sample profile separates confirmed from self-reported and shows its gaps", async ({ page }) => {
  await page.goto("/sample-profile");
  await expect(page.getByText("Sample profile: fictional business")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Confirmed by both" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "What this record does not show" })).toBeVisible();
  await expect(page.getByText("3 of 22 loans were entered by the operator only")).toBeVisible();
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

test("signed-out visitors to the staff integrity queue are sent to sign-in", async ({ page }) => {
  await page.goto("/admin/integrity");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fadmin%2Fintegrity$/);
});

test("the old discovery page now opens the marketplace", async ({ page }) => {
  await page.goto("/discover");
  await expect(page).toHaveURL(/\/marketplace$/);
});

test("the marketplace filters, switches views and never starts a real introduction", async ({ page }) => {
  await page.goto("/marketplace");
  const count = page.getByTestId("result-count");
  // Operators come first.
  await expect(count).toContainText("11 operators");
  await page.getByRole("tab", { name: "developments" }).click();
  await expect(count).toContainText("17 developments");
  // Filters live in a side panel on large screens and a sheet on small ones.
  const filters = page.getByRole("complementary", { name: "Filters" });
  const small = (page.viewportSize()?.width ?? 1280) < 1024;
  if (small) await page.getByRole("button", { name: /^Filters/ }).click();
  await filters.getByRole("button", { name: "HMO", exact: true }).click();
  await expect(count).toContainText("3 developments");
  await expect(page).toHaveURL(/strategies=HMO/);
  if (small) await page.getByRole("button", { name: "Close filters" }).click();
  await page.getByRole("button", { name: "Map view" }).click();
  await expect(page.getByRole("group", { name: /Map of 3 fictional developments/ })).toBeVisible();
  await page.getByRole("tab", { name: "operators" }).click();
  await expect(count).toContainText("operators");

  await page.goto("/marketplace/developments/sneinton-seven-bed-hmo");
  await expect(page.getByText("Demonstration project")).toBeVisible();
  await page.getByRole("button", { name: "Express interest" }).click();
  await expect(page.getByRole("dialog")).toContainText("Nothing has been sent and nobody has been contacted.");
  await page.getByRole("button", { name: "Keep exploring" }).click();
  const body = (await page.locator("body").innerText()).toLowerCase();
  for (const banned of ["% a year", "% p.a", "% return", "interest rate:", "yield"]) expect(body).not.toContain(banned);
});

test("operators can be saved and compared, and profiles show negative history", async ({ page }) => {
  await page.goto("/marketplace/operators/brackenwold");
  await expect(page.getByText("1 open dispute").first()).toBeVisible();
  await page.goto("/marketplace/operators/fernhollow");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^Compare Fernhollow/ }).click();
  await page.goto("/marketplace/operators/larchmere");
  await page.getByRole("button", { name: /^Compare Larchmere/ }).click();
  await page.goto("/marketplace/compare");
  await expect(page.getByRole("columnheader", { name: /Fernhollow Homes Ltd/ })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: /Larchmere Living Ltd/ })).toBeVisible();
  await page.goto("/marketplace/saved");
  await expect(page.getByRole("heading", { name: /Saved operators/ })).toContainText("1");
});

test("the email list asks for no address until it is open", async ({ page }) => {
  await page.goto("/#pilot");
  await expect(page.getByText("we are not collecting addresses")).toBeVisible();
  for (const [path, title, other] of [["/early-access", "Check the record before you lend.", "I am a property operator"], ["/early-access/operators", "Let past lenders confirm you paid them back.", "I am an investor"]]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("heading", { name: "The email list is not open yet" })).toBeVisible();
    await expect(page.getByRole("form", { name: "Join the email list" })).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("link", { name: other })).toBeVisible();
  }
});

test("the advert page says what it is, asks one question, and takes no address until the list is open", async ({ page }) => {
  for (const [path, heading] of [["/launch", null], ["/launch?as=nonsense", null], ["/launch?as=investor", "Join as an investor"], ["/launch?as=operator", "Join as a property operator"]] as const) {
    // The page arrives in two pieces, and for a moment both are there.
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1, name: "Anyone can say they repay their loans. We ask the person who lent the money." })).toBeVisible();
    await expect(page.getByText("Launching early 2027")).toBeVisible();
    // The founder cut the risk wording here to three words in the footer on 27 December 2026. The link to the risks stays.
    await expect(page.getByText(/capital (is )?at risk/i)).toHaveCount(1);
    await expect(page.getByRole("contentinfo").getByText("Capital at risk", { exact: true })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/lose (some|money)|money lent\./i);
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "The risks of lending" })).toBeVisible();
    // The fixed return wording waits for a solicitor, and no figure is ever given.
    await expect(page.getByRole("main")).not.toContainText(/%|fixed return/i);
    const join = page.locator("#join");
    if (heading) {
      await expect(join.getByRole("heading", { name: heading })).toBeVisible();
      await expect(join.getByRole("heading", { name: "The email list is not open yet" })).toBeVisible();
    } else {
      await expect(join.getByRole("link")).toHaveText(["Join as an investor", "Join as a property operator"]);
    }
    await expect(page.getByRole("textbox")).toHaveCount(0);
    // The founder took the banner and the placeholder line off this page only. What is made up still says so, and the legal notice stays.
    await expect(page.getByTestId("demo-banner")).toHaveCount(0);
    await expect(page.getByText("placeholder pending")).toHaveCount(0);
    await expect(page.getByText("Made-up loans to Fernhollow Homes Ltd, a fictional company.")).toBeVisible();
    await expect(page.getByText(/^Made-up project, /)).toHaveCount(4);
    await expect(page.getByTestId("disclaimer")).toContainText("introductions and investment are switched off");
    await expect(page.getByTestId("disclaimer")).toBeVisible();
  }
});

test("the privacy and about pages say capital is at risk, and keep the full notice", async ({ page }) => {
  for (const path of ["/early-access/privacy", "/about"]) {
    await page.goto(path);
    await expect(page.getByRole("main").getByText("Capital at risk", { exact: true })).toBeVisible();
    await expect(page.getByTestId("disclaimer")).toContainText("can lose some or all of the money lent");
  }
});

test("the advert page's footer goes to who holds an email address, which names nobody while the list is closed", async ({ page }) => {
  await page.goto("/launch");
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy and the email list" })).toBeVisible();
  await expect(page.getByText("The email list is not open, and we are not adding anybody to it at the moment.")).toBeVisible();
});

test("the advert page's example record shows an on-time loan, a late one and one nobody has backed up", async ({ page }) => {
  await page.goto("/launch", { waitUntil: "networkidle" });
  const shown = page.locator("[data-testid^=loan-]:visible");
  await expect(shown).toHaveCount(1);
  await expect(shown).toContainText("Both people say it came back on time.");
  await page.getByRole("radio", { name: "On time" }).press("ArrowRight");
  await expect(shown).toHaveCount(1);
  await expect(shown).toContainText("A month late");
  await expect(shown.getByText("Confirmed by both")).toHaveCount(4);
  await page.getByRole("radio", { name: "Late" }).press("ArrowRight");
  await expect(shown).toContainText("It stays marked as self-reported until the lender agrees.");
  await expect(shown.getByText("Only the operator says so", { exact: true })).toHaveCount(4);
  await expect(shown.getByText("Confirmed by both")).toHaveCount(0);
});

test("every way into the example marketplace from the advert page opens it, saying it is made up", async ({ page }) => {
  await page.goto("/launch", { waitUntil: "networkidle" });
  const links = await page.locator("main a[href^='/marketplace']").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  expect(links).toHaveLength(11);
  for (const href of links) {
    expect((await page.goto(href))?.status(), href).toBe(200);
    await expect(page.getByTestId("demo-banner")).toBeVisible();
  }
});

test("the advert page shows one side's benefits at a time, starting with the visitor's own", async ({ page }) => {
  const investors = page.locator("#for-investors");
  const operators = page.locator("#for-operators");
  // The page arrives in two pieces, and for a moment both are there.
  await page.goto("/launch?as=operator", { waitUntil: "networkidle" });
  await expect(operators).toBeVisible();
  await expect(investors).toBeHidden();
  await page.goto("/launch", { waitUntil: "networkidle" });
  await expect(investors).toBeVisible();
  await expect(operators).toBeHidden();
  await expect(investors.locator("li:visible")).toHaveCount(6);
  await investors.getByText("7 more reasons to join").click();
  await expect(investors.locator("li:visible")).toHaveCount(13);
  await page.getByRole("radio", { name: "For investors" }).press("ArrowRight");
  await expect(operators).toBeVisible();
  await expect(investors).toBeHidden();
  await operators.getByText("8 more reasons to join").click();
  await expect(operators.locator("li:visible")).toHaveCount(14);
  await operators.getByRole("link", { name: "Join as a property operator" }).click();
  await expect(page).toHaveURL(/as=operator#join/);
  await expect(page.locator("#join").getByRole("heading", { name: "Join as a property operator" })).toBeInViewport();
  await page.locator("#join").getByRole("link", { name: "I am an investor" }).click();
  await expect(page.locator("#join").getByRole("heading", { name: "Join as an investor" })).toBeVisible();
});

test("the investor and operator pages carry every benefit, split by what works today", async ({ page }) => {
  for (const [path, count] of [["/for-lenders", 13], ["/for-operators", 14]] as const) {
    await page.goto(path);
    const all = page.getByTestId("all-benefits");
    await expect(all.getByRole("listitem")).toHaveCount(count);
    await expect(all.getByRole("heading", { name: "When we launch" })).toBeVisible();
    await expect(all.getByRole("heading", { name: "Already works" })).toBeVisible();
  }
});

test("the contact page offers no form when messages cannot be saved", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByText("Messages are not set up on this site yet")).toBeVisible();
  await expect(page.getByLabel(/email/i)).toHaveCount(0);
});

test("one proposition on the homepage, investor, operator and sign-up pages", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#how")).toContainText("only when the operator and the investor both confirm it");
  for (const path of ["/for-lenders", "/for-operators"]) {
    await page.goto(path);
    // Explained once, on the homepage.
    await expect(page.getByRole("main").getByRole("heading", { name: "How it works" })).toHaveCount(0);
    await expect(page.getByTestId("live-vs-demo")).toContainText("Demonstration, with fictional data");
    await expect(page.getByTestId("live-vs-demo")).toContainText("Introductions stay switched off for real users");
  }
  await page.goto("/sign-up");
  await expect(page.getByRole("main").getByRole("link", { name: "Try the demo" })).toHaveAttribute("href", "/demo");
  await page.goto("/sign-up?as=investor");
  await expect(page.getByText(/the marketplace is a demonstration with fictional data and introductions are not live yet/)).toBeVisible();
});

test("every Fernhollow figure comes from one loan book", async ({ page }) => {
  await page.goto("/marketplace/operators/fernhollow");
  await expect(page.locator("body")).toContainText("£490k");
  await page.goto("/demo/operator");
  await expect(page.locator("body")).toContainText("£490k");
  await page.goto("/sample-profile");
  await expect(page.locator("body")).toContainText("£490,000");
});

test("the homepage example is a real entry in the demonstration loan book", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("try-step")).toContainText("£40,000, due back on 30 July 2027");
  await page.goto("/demo/investor");
  await expect(page.getByRole("main")).toContainText("£40,000");
});

test("the HMO downside models refinance proceeds against principal", async ({ page }) => {
  await page.goto("/marketplace/developments/sneinton-seven-bed-hmo");
  const table = page.getByTestId("downside-table");
  await expect(table).toContainText("Refinance at 70%");
  for (const t of ["£364,000", "+£44,000", "£327,600", "+£7,600", "£291,200", "−£28,800 short", "£254,800", "−£65,200 short"]) await expect(table).toContainText(t);
  await expect(page.getByTestId("break-even")).toContainText("12%");
  const money = page.getByTestId("funding");
  await expect(money).toContainText("Still sought£170,000");
  await expect(money).toContainText("Total needed£320,000");
  await expect(money).toContainText("Confirmed by both sides, 3 investors£150,000");
  await expect(page.locator("body")).not.toContainText("above all borrowing");
});

test("a finished project shows what was borrowed and repaid, and seeks nothing", async ({ page }) => {
  await page.goto("/marketplace/developments/beeston-five-bed-hmo");
  await expect(page.getByTestId("funding")).toContainText("Borrowed for this project£290,000");
  await expect(page.getByTestId("funding")).toContainText("£290,000 repaid, £0 outstanding");
  await expect(page.locator("main:visible")).not.toContainText("Still sought");
  await expect(page.locator("main:visible")).not.toContainText("Total funding needed");
});

test("comparison keeps a place to add the next operator, up to four", async ({ page }) => {
  await page.goto("/marketplace/compare");
  await page.waitForLoadState("networkidle");
  for (const name of ["Fernhollow Homes Ltd", "Larchmere Living Ltd", "Copperwick", "Harbourline"]) {
    const add = page.getByLabel("Add operator").first();
    const value = await add.locator("option", { hasText: name }).getAttribute("value");
    await add.selectOption(value!);
    await expect(page.getByRole("columnheader", { name: new RegExp(name) })).toBeVisible();
  }
  await expect(page.getByLabel("Add operator")).toHaveCount(0);
  await page.getByRole("button", { name: /^Remove Copperwick/ }).click();
  await expect(page.getByLabel("Add operator")).toHaveCount(1);
});

const ALL_PUBLIC = ["/", "/marketplace", "/marketplace?view=map", "/marketplace?tab=developments", "/marketplace/operators/fernhollow", "/marketplace/developments/sneinton-seven-bed-hmo", "/for-lenders", "/for-operators", "/pricing", "/demo", "/demo/loan", "/demo/investor", "/demo/operator", "/sample-profile", "/how-it-works", "/verification", "/guides/investors", "/guides/operators", "/risks", "/complaints", "/cookies", "/accessibility", "/account-recovery", "/status", "/unavailable", "/about", "/trust", "/support", "/account-closed", "/contact", "/sign-up", "/request-invitation", "/launch", "/early-access", "/early-access/operators", "/early-access/privacy", "/invitation", "/invitation/past-loans", "/demo/join", "/demo/list", "/marketplace/investors", "/demo/introductions", "/demo/admin"];

test("no public page scrolls sideways or shows the old name", async ({ page }) => {
  for (const path of ALL_PUBLIC) {
    await page.goto(path);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `${path} is wider than the screen`).toBeLessThanOrEqual(0);
    expect(await page.locator("body").innerText(), `${path} shows the old name`).not.toMatch(/cosignal|domarity/i);
  }
});

test("the standard pages exist and are linked from the footer", async ({ page }) => {
  for (const [path, h1, label] of [["/about", "About Gablevest", "About"], ["/trust", "Trust Centre"], ["/support", "Help centre"], ["/contact", "Contact us", "Contact"], ["/how-it-works", "How it works"], ["/verification", "What we check"], ["/guides/investors", "Investor guide"], ["/guides/operators", "Operator guide"], ["/risks", "The risks of lending"], ["/complaints", "Complaints"], ["/cookies", "Cookies and storage", "Cookies"], ["/accessibility", "Accessibility"], ["/account-recovery", "Getting back into your account", "Account recovery"], ["/status", "Service status"]] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: h1 })).toBeVisible();
    await expect(page.getByTestId("demo-banner")).toBeVisible();
    await expect(page.getByTestId("disclaimer")).toContainText("we never hold or move money");
    // On a phone the second half of the footer is folded under one button.
    const fold = page.getByRole("contentinfo").getByRole("button", { name: "Guides, checks and policies" });
    if (await fold.isVisible()) await fold.click();
    await expect(page.getByRole("contentinfo").getByRole("link", { name: label ?? h1, exact: true })).toBeVisible();
  }
  await page.goto("/trust");
  await expect(page.locator("#demonstration")).toContainText("introductions are switched off for real users");
});

test("development cards show security, smallest share and exit", async ({ page }) => {
  await page.goto("/marketplace?tab=developments");
  const card = page.locator("article").first();
  for (const t of ["Security offered", "Smallest loan", "Plans to repay by", "Self-reported", "Capital at risk"]) await expect(card).toContainText(t);
});

test("nothing on a project card is cut off, at any screen width", async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/marketplace?tab=developments", "/demo/investor#discover", "/marketplace/operators/fernhollow"]) {
      await page.goto(path);
      await expect(page.locator("article dl").first()).toBeAttached();
      const cut = await page.locator("article").evaluateAll((cards) =>
        cards.flatMap((card) => {
          const edge = card.getBoundingClientRect();
          return [...card.querySelectorAll("dt, dd, p, h3")]
            .filter((e) => {
              const text = document.createRange();
              text.selectNodeContents(e);
              return text.getBoundingClientRect().right > edge.right - 8 && edge.width > 0;
            })
            .map((e) => e.textContent);
        }),
      );
      expect(cut, `${path} at ${width}`).toEqual([]);
    }
  }
});

test("the investor page shows a late loan next to the ones repaid on time", async ({ page }) => {
  await page.goto("/for-lenders");
  const late = page.getByRole("row", { name: /Four-bed HMO, Bulwell/ });
  await expect(late).toContainText("Repaid late, by about a month");
  await expect(page.getByRole("row", { name: /Two flats above a shop/ })).toContainText("Self-reported by the operator");
});

test("the Trust Centre separates the operator checks we have built from the planned ones", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "what each check does not tell you" }).click();
  await expect(page).toHaveURL(/\/trust#checks$/);
  const list = (title: string) => page.locator("#checks div", { has: page.getByRole("heading", { name: title, exact: true }) }).last();
  const built = list("Operators, from Companies House");
  await expect(built).toContainText("Insolvency history");
  await expect(built).toContainText("Tested with fictional companies so far");
  for (const planned of ["Identity", "References", "Project evidence", "Repayment evidence", "Charges compared with recorded loans"]) {
    await expect(built.getByText(planned, { exact: true })).toHaveCount(0);
    await expect(list("Operators, planned").getByText(planned, { exact: true })).toBeVisible();
  }
  await expect(list("Operators, planned")).toContainText("We do not do these checks today");
});

test("the homepage stays short on a phone and links to the common questions", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  // About 5,900 here with the operator profile, portraits and photographs, including the "not configured" notice
  // (260). GitHub's machine measures about 110 more. It was once 8,400.
  expect(await page.evaluate(() => document.body.scrollHeight)).toBeLessThan(6100);
  await page.getByRole("link", { name: "common questions" }).click();
  await expect(page).toHaveURL(/\/trust#questions$/);
  await page.getByText("What stops an operator making up a track record?").click();
  await expect(page.getByText("reviews come only from the other side of a loan")).toBeVisible();
});

test("the draft privacy notice and terms cannot be seen or found by visitors", async ({ page }) => {
  for (const path of ["/privacy", "/terms"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  }
  await page.goto("/");
  await expect(page.locator('a[href="/privacy"], a[href="/terms"]')).toHaveCount(0);
  await page.goto("/admin/legal/privacy");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("the demo loan asks before a repayment is confirmed ahead of earlier steps", async ({ page }) => {
  await page.goto("/demo/loan");
  const repaid = page.getByTestId("demo-milestone-6");
  const confirm = repaid.getByRole("button", { name: /^Confirm: Capital repaid/ });
  await confirm.click();
  await expect(repaid.getByRole("alert")).toContainText("You have not confirmed steps 4 and 5.");
  await expect(repaid.locator("[data-status]")).toHaveAttribute("data-status", "pending");
  await repaid.getByRole("button", { name: "Go back" }).click();
  await expect(repaid.getByRole("alert")).toHaveCount(0);
  await confirm.click();
  await repaid.getByRole("button", { name: "Yes, confirm it" }).click();
  await expect(repaid.locator("[data-status]")).toHaveAttribute("data-status", "one_party");
});

test("a full postcode finds the project in that district, and a miss says why", async ({ page }) => {
  await page.goto("/marketplace?tab=developments&q=NG2%204AB");
  await expect(page.getByTestId("result-count")).toHaveText("1 development");
  await expect(page.getByRole("region", { name: "Results" }).getByRole("link", { name: "Seven-bed HMO conversion" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Results" })).toContainText("61.6%");
  await page.goto("/marketplace?tab=developments&q=NG24%201AA");
  await expect(page.getByText("Nothing here is in NG24. Try the town instead, or remove a filter.", { exact: false })).toBeVisible();
});

test("the homepage shows good and bad records, both sides of a disagreement, and plain answers", async ({ page }) => {
  await page.goto("/");
  const table = page.getByRole("region", { name: "Some of the operators" });
  await expect(table).toContainText("1 default on record");
  await expect(table).toContainText("1 open dispute");
  await expect(table).toContainText("No loans due for repayment yet");
  await page.getByText("What happens when the two sides disagree?").click();
  await expect(page.getByText("We do not decide who is right.")).toBeVisible();
  await page.getByText("Can an operator hide a late repayment?").click();
  await expect(page.getByText("The first due date stays on the record")).toBeVisible();
  await page.getByRole("link", { name: "See an example track record" }).click();
  await expect(page).toHaveURL(/operators\/fernhollow#track-record$/);
});
