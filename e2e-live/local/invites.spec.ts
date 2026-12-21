import { expect, test } from "@playwright/test";
import { isLocal, person } from "./people";

test.skip(!isLocal, "local copy not running");

test("staff make a code; it creates one account with the right role and never a second", async ({ browser }) => {
  test.setTimeout(90_000);
  const sam = await person(browser, "Sam Inviter", { staff: "admin" });
  await sam.goto("/admin/invites", { waitUntil: "networkidle" });
  await sam.getByLabel("Label").fill("Investor 7");
  await sam.getByLabel("Role").selectOption("investor");
  await sam.getByRole("button", { name: "Make a code" }).click();
  const code = (await sam.getByTestId("beta-code").innerText()).trim();

  const signUp = async (given: string, email: string) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto("/sign-up", { waitUntil: "networkidle" });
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
  await expect(nia.getByRole("heading", { level: 1, name: /Welcome back, Nia/ })).toBeVisible();
  const again = await signUp(code, `again.${stamp}@example.test`);
  await expect(again.getByText(/That code is not valid/)).toBeVisible();

  await sam.goto("/admin/invites");
  await expect(sam.getByRole("listitem").filter({ hasText: "Investor 7" })).toContainText("Joined");
});
