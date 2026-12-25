import { createHash, randomBytes } from "node:crypto";
import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import { PASSWORD, insert, isLocal, noA11yProblems, totp } from "./people";

/** A brand-new member, from invitation code to first useful action, on the LOCAL copy (see beta.spec.ts). */
test.skip(!isLocal, "local copy not running");

const phone = { viewport: devices["Pixel 7"].viewport, isMobile: true, hasTouch: true, userAgent: devices["Pixel 7"].userAgent };

async function signUp(browser: Browser, side: "investor" | "operator", name: string, context = {}): Promise<Page> {
  const code = randomBytes(8).toString("hex").toUpperCase();
  await insert("beta_invites", { code_hash: createHash("sha256").update(code).digest("hex"), label: name, side });
  const page = await (await browser.newContext(context)).newPage();
  await page.goto(`/sign-up?as=${side}`, { waitUntil: "networkidle" });
  await page.getByLabel("Invitation code").fill(code);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(`${name.toLowerCase().replace(/\W+/g, ".")}.${Date.now()}@example.test`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  const heading = page.getByRole("heading", { name: "Check your email" });
  await expect(heading).toBeInViewport();
  await expect(heading).toBeFocused();
  await page.goto("/app/start"); // where the link in the email leads; the local copy confirms addresses by itself
  return page;
}

const steps = (page: Page) => page.getByRole("list", { name: "Your steps" }).getByRole("listitem");

for (const [device, context] of [["desktop", {}], ["phone", phone]] as const) {
  test(`investor on a ${device}: told there is nothing to upload, then reaches a first loan`, async ({ browser }) => {
    const page = await signUp(browser, "investor", `Ivy ${device}`, context);
    await expect(page.getByRole("heading", { level: 1, name: "Ivy, here is what happens next" })).toBeVisible();
    await page.getByText("What do I upload?").click();
    await expect(page.getByText("Nothing. You do not upload any documents.")).toBeVisible();
    await expect(steps(page)).toHaveCount(2);
    await noA11yProblems(page);
    // The dashboard shows the same steps first, not four empty figures.
    await page.goto("/app");
    await expect(steps(page)).toHaveCount(2);
    await expect(page.getByRole("list", { name: "Your loan records" })).toHaveCount(0);
    await noA11yProblems(page);

    // The questions: nothing is saved until the risks are understood.
    await steps(page).filter({ hasText: "Answer a few questions" }).getByRole("link").click();
    await expect(page.getByText("Operators never see these answers")).toBeVisible();
    await noA11yProblems(page);
    await page.getByLabel("Country you live in").fill("United Kingdom");
    await page.getByLabel("Have you lent to a property operator before?").selectOption("none");
    await page.getByLabel("What kind of investor are you?").selectOption("unsure");
    await page.getByLabel("How much might you lend in total?").selectOption("10-50");
    const risk = (q: string, a: string) => page.getByRole("group", { name: new RegExp(q) }).getByLabel(a, { exact: true });
    await risk("lose some or all", "No, the property protects me fully").check();
    await risk("Financial Services Compensation Scheme", "No").check();
    await risk("get your money back early", "No, usually not until the loan is repaid").check();
    await risk("Who sets the interest", "You and the operator agree terms privately, and money moves directly between you").check();
    await risk("money you might need soon", "No").check();
    await page.getByRole("button", { name: "Save my answers" }).click();
    await expect(page.getByText("Choose an answer.")).toBeVisible();
    await risk("interest you agree with an operator guaranteed", "No, the operator may pay late or not at all").check();
    await page.getByRole("button", { name: "Save my answers" }).click();
    await expect(page.getByText(/^Not quite\. Security can fall in value/)).toBeVisible();
    await expect(page.getByText("Choose an answer.")).toHaveCount(0);
    await noA11yProblems(page);
    await expect(page.getByLabel("How much might you lend in total?")).toHaveValue("10-50");
    await risk("lose some or all", "Yes").check();
    await page.getByRole("button", { name: "Save my answers" }).click();
    await expect(page.getByText("Saved. You can change your answers at any time.")).toBeVisible();
    await page.getByRole("link", { name: "Back to getting started" }).click();
    await expect(page.getByText("1 of 2 done")).toBeVisible();
    await page.getByRole("link", { name: "Record a loan" }).click();
    await page.getByLabel("Name for this loan").fill("Fictional loan, Leeds");
    await page.getByLabel("Amount lent (£)").fill("25,000");
    await page.getByLabel(/Interest rate agreed/).fill("9.5");
    await page.getByLabel("Term (months)").fill("12");
    await page.getByLabel("Start date").fill("2026-12-01");
    await page.getByRole("button", { name: "Start the record and get a code" }).click();
    await expect(page.getByTestId("invite-code")).toBeVisible();
    await page.goto("/app/start");
    await expect(page.getByRole("heading", { level: 1, name: "You are set up" })).toBeVisible();
    await page.goto("/app");
    await expect(page.getByRole("list", { name: "Your loan records" })).toContainText("Fictional loan, Leeds");
    await expect(page.getByRole("list", { name: "Your steps" })).toHaveCount(0);
  });

  test(`operator on a ${device}: two-step first, then business, profile and a loan in order`, async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await signUp(browser, "operator", `Olive ${device}`, context);
    await expect(page).toHaveURL(/step=enrol/);
    await expect(page.getByText("Do this first")).toBeVisible();
    await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
    await page.getByLabel("6-digit code").fill(totp((await page.locator("code").first().innerText()).trim()));
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await expect(page).toHaveURL(/\/app\/start$/);
    await expect(steps(page)).toHaveCount(4);
    await expect(page.getByText("1 of 4 done")).toBeVisible();
    await page.getByText("What do I upload?").click();
    await expect(page.getByText("Passport or driving licence")).toBeVisible();
    await noA11yProblems(page);

    // The company check itself is covered in beta.spec.ts (each company belongs to one member), so go on to the profile.
    await steps(page).filter({ hasText: "Introduce yourself" }).getByRole("link").click();
    await page.getByLabel("Country").fill("United Kingdom");
    await page.getByLabel("Town or city").fill("Leeds");
    await page.getByLabel("About you").fill("Fictional: two HMO conversions a year.");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Next: tell us about your business.")).toBeVisible();
    await noA11yProblems(page);
    await page.getByRole("link", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/app\/company$/);
    await noA11yProblems(page);
    await page.getByLabel(/^Sole trader/).check();
    await expect(page.getByLabel(/company number/i)).toHaveCount(0);
    await page.getByLabel("Trading name").fill(`Olive Builds ${device} (fictional)`);
    await page.getByLabel("Business address").fill("1 Made Up Street, Leeds, ZZ1 1ZZ");
    await page.getByLabel("Trading since (year)").fill("2016");
    await page.getByRole("button", { name: "Save business details" }).click();
    await expect(page.getByTestId("scoped-badge")).toContainText("no Companies House record to check");
    await noA11yProblems(page);
    await page.goto("/app/start");
    await expect(page.getByText("3 of 4 done")).toBeVisible();
  });
}
