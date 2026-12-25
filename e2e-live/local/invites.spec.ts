import { expect, test } from "@playwright/test";
import { isLocal, noA11yProblems, person } from "./people";

test.skip(!isLocal, "local copy not running");

test("staff make a code; it creates one account with the right role and never a second", async ({ browser }) => {
  test.setTimeout(90_000);
  const sam = await person(browser, "Sam Inviter", { staff: "admin" });
  await sam.goto("/admin/invites", { waitUntil: "networkidle" });
  await sam.getByLabel("Label").fill("Investor 7");
  await sam.getByLabel("Role").selectOption("investor");
  await sam.getByRole("button", { name: "Make an invitation" }).click();
  const code = (await sam.getByTestId("beta-code").innerText()).trim();

  const signUp = async (given: string, email: string) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto("/sign-up?as=investor", { waitUntil: "networkidle" });
    await page.getByLabel("Invitation code").fill(given);
    await page.getByLabel("Full name").fill("Nia Newcomer");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("Fictional-people-only-1");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();
    return page;
  };
  const stamp = Date.now();
  const wrong = await signUp("0000-0000-0000-0000", `wrong.${stamp}@example.test`);
  await expect(wrong.getByText(/That code is not valid/)).toBeVisible();
  const nia = await signUp(code.toLowerCase(), `nia.${stamp}@example.test`);
  await expect(nia.getByText(/Check your email/)).toBeVisible();
  await nia.goto("/app"); // the local copy confirms addresses by itself
  await expect(nia.getByRole("heading", { level: 1, name: "Welcome, Nia" })).toBeVisible();
  const again = await signUp(code, `again.${stamp}@example.test`);
  await expect(again.getByText(/This invitation has already been used/).first()).toBeVisible();

  await sam.goto("/admin/invites");
  await expect(sam.getByRole("listitem").filter({ hasText: "Investor 7" })).toContainText("Joined");
});

test("an invitation for one address: opening it uses nothing up, only that address can join, and it can be replaced", async ({ browser }) => {
  test.setTimeout(120_000);
  const sam = await person(browser, "Sam Addresses", { staff: "admin" });
  const stamp = Date.now();
  const address = `nadia.${stamp}@example.test`;
  await sam.goto("/admin/invites", { waitUntil: "networkidle" });
  await sam.getByLabel("Label").fill(`Operator ${stamp}`);
  await sam.getByLabel("Their email address (optional)").fill(address);
  await sam.getByLabel("Role").selectOption("operator");
  await sam.getByRole("button", { name: "Make an invitation" }).click();
  const first = (await sam.getByTestId("beta-code").innerText()).trim();
  await sam.reload({ waitUntil: "networkidle" });
  await sam.getByRole("button", { name: `Replace Operator ${stamp}` }).click();
  const code = (await sam.getByTestId("new-code").innerText()).trim();

  const page = await (await browser.newContext()).newPage();
  await page.goto(`/join#${first}`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "There is a newer invitation" })).toBeVisible();
  const open = async () => {
    const p = await (await browser.newContext()).newPage();
    await p.goto(`/join#${code}`, { waitUntil: "networkidle" });
    await expect(p.getByRole("heading", { name: "You are invited to join as an operator" })).toBeVisible();
    await expect(p.getByText("n…@example.test")).toBeVisible();
    return p;
  };
  await noA11yProblems(await open());
  const nadia = await open(); // a second look works just as well
  await nadia.getByRole("link", { name: "Create my account" }).click();
  await expect(nadia.getByRole("heading", { level: 1, name: "Create your operator account" })).toBeVisible();
  await nadia.waitForLoadState("networkidle");
  await expect(nadia.getByLabel("Invitation code")).toHaveValue(code);
  await nadia.getByLabel("Full name").fill("Nadia Newcomer");
  await nadia.getByLabel("Email").fill(`other.${stamp}@example.test`);
  await nadia.getByLabel("Password").fill("Fictional-people-only-1");
  await nadia.getByRole("checkbox").check();
  await nadia.getByRole("button", { name: "Create account" }).click();
  await expect(nadia.getByText(/This invitation is for a different email address/).first()).toBeVisible();
  await nadia.getByLabel("Email").fill(address);
  await nadia.getByRole("button", { name: "Create account" }).click();
  await expect(nadia.getByText(/Check your email/)).toBeVisible();
});

test("a member accepts an invitation for a second role", async ({ browser }) => {
  test.setTimeout(120_000);
  const sam = await person(browser, "Sam Second", { staff: "admin" });
  await sam.goto("/admin/invites", { waitUntil: "networkidle" });
  await sam.getByLabel("Label").fill("Second role");
  await sam.getByLabel("Role").selectOption("operator");
  await sam.getByRole("button", { name: "Make an invitation" }).click();
  const code = (await sam.getByTestId("beta-code").innerText()).trim();
  const ivan = await person(browser, "Ivan Investor", { roles: ["investor"] });
  await ivan.goto(`/join#${code}`, { waitUntil: "networkidle" });
  await ivan.getByRole("button", { name: "Accept" }).click();
  // Operators need two-step sign-in, so that is the first thing they are asked for.
  await expect(ivan).toHaveURL(/step=enrol/);
});
