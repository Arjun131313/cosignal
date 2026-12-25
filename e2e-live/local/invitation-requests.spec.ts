import { expect, test } from "@playwright/test";
import { api, codeEmailedTo, emailsOn, isLocal, noA11yProblems, person } from "./people";

test.skip(!isLocal, "local copy not running");

async function open(enabled: boolean) {
  await api("/rest/v1/platform_switches?key=eq.invitation_requests", { enabled }, "PATCH");
  await api("/rest/v1/retention_periods?kind=eq.invitation_requests", { enabled }, "PATCH");
}
test.afterEach(() => open(false));

test("a visitor asks for an invitation once it is switched on, and staff answer", async ({ browser }) => {
  test.setTimeout(120_000);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/request-invitation");
  await expect(visitor.getByRole("heading", { name: "Applications are not open yet" })).toBeVisible();
  await visitor.goto("/sign-up", { waitUntil: "networkidle" });
  await expect(visitor.getByRole("link", { name: "Apply for early access" })).toHaveCount(0);

  await emailsOn();
  await open(true);
  const stamp = Date.now();
  const ask = async (email: string) => {
    await visitor.goto("/sign-up");
    await visitor.getByRole("link", { name: "Apply for early access" }).click();
    await visitor.waitForLoadState("networkidle");
    await visitor.getByRole("button", { name: "Apply" }).click();
    await expect(visitor.getByText("Enter a valid email address")).toBeVisible();
    await visitor.getByLabel("Your email").fill(email);
    await visitor.getByLabel(/who borrows privately/).check();
    await visitor.getByLabel(/What would you use it for/).fill("Two loans running");
    await visitor.getByRole("button", { name: "Apply" }).click();
    await expect(visitor.getByText("Your application counts once you have pressed Confirm.")).toBeVisible();
  };
  await ask(`olive.${stamp}@example.test`);
  await ask(`unwanted.${stamp}@example.test`);

  const confirm = async (who: string) => {
    const address = `${who}.${stamp}@example.test`;
    await visitor.goto("about:blank");
    await visitor.goto(`/early-access/application#${codeEmailedTo(address, "confirm_application")}`, { waitUntil: "networkidle" });
    await noA11yProblems(visitor);
    await visitor.getByRole("button", { name: "Confirm" }).click();
    await expect(visitor.getByText("Your address is confirmed.")).toBeVisible();
  };
  await confirm("olive");
  // Somebody who changes their mind.
  await ask(`wendy.${stamp}@example.test`);
  await confirm("wendy");
  await visitor.getByRole("button", { name: "Withdraw my application" }).click();
  await visitor.getByRole("button", { name: "Withdraw and delete" }).click();
  await expect(visitor.getByText("We have deleted your application and your address.")).toBeVisible();

  const sam = await person(browser, "Sam Answers", { staff: "admin" });
  await sam.goto("/admin/invites", { waitUntil: "networkidle" });
  await expect(sam.getByRole("heading", { name: `wendy.${stamp}@example.test` })).toHaveCount(0);
  // Not confirmed, so there is no way to invite them.
  await expect(sam.getByRole("button", { name: `Invite unwanted.${stamp}@example.test` })).toHaveCount(0);
  await noA11yProblems(sam);
  await sam.getByRole("button", { name: `Delete the application from unwanted.${stamp}@example.test` }).click();
  await expect(sam.getByRole("heading", { name: `unwanted.${stamp}@example.test` })).toHaveCount(0);
  await sam.getByRole("button", { name: `Invite olive.${stamp}@example.test` }).click();
  const code = (await sam.getByTestId("request-code").innerText()).trim();
  const href = (await sam.getByRole("link", { name: "Write the email" }).getAttribute("href"))!;
  expect(decodeURIComponent(href)).toContain(code);

  await visitor.goto("/sign-up?as=operator", { waitUntil: "networkidle" });
  await visitor.getByLabel("Invitation code").fill(code);
  await visitor.getByLabel("Full name").fill("Olive Operator");
  await visitor.getByLabel("Email").fill(`olive.${stamp}@example.test`);
  await visitor.getByLabel("Password").fill("Fictional-people-only-1");
  await visitor.getByRole("checkbox").check();
  await visitor.getByRole("button", { name: "Create account" }).click();
  await expect(visitor.getByText(/Check your email/)).toBeVisible();
  await sam.reload();
  await expect(sam.getByRole("heading", { name: `olive.${stamp}@example.test` })).toHaveCount(0);
});
