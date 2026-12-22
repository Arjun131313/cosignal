import { expect, test } from "@playwright/test";
import { api, isLocal, person } from "./people";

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
  await expect(visitor.getByRole("heading", { name: "Requests are not open yet" })).toBeVisible();
  await visitor.goto("/sign-up", { waitUntil: "networkidle" });
  await expect(visitor.getByRole("link", { name: "Request an invitation" })).toHaveCount(0);

  await open(true);
  const stamp = Date.now();
  const ask = async (email: string) => {
    await visitor.goto("/sign-up");
    await visitor.getByRole("link", { name: "Request an invitation" }).click();
    await visitor.waitForLoadState("networkidle");
    await visitor.getByRole("button", { name: "Request an invitation" }).click();
    await expect(visitor.getByText("Enter a valid email address")).toBeVisible();
    await visitor.getByLabel("Your email").fill(email);
    await visitor.getByLabel(/who borrows privately/).check();
    await visitor.getByLabel(/What would you use it for/).fill("Two loans running");
    await visitor.getByRole("button", { name: "Request an invitation" }).click();
    await expect(visitor.getByText("A person reads each request.")).toBeVisible();
  };
  await ask(`olive.${stamp}@example.test`);
  await ask(`unwanted.${stamp}@example.test`);

  const sam = await person(browser, "Sam Answers", { staff: "admin" });
  await sam.goto("/admin/invites", { waitUntil: "networkidle" });
  await sam.getByRole("button", { name: `Say no and delete the request from unwanted.${stamp}@example.test` }).click();
  await expect(sam.getByRole("heading", { name: `unwanted.${stamp}@example.test` })).toHaveCount(0);
  await sam.getByRole("button", { name: `Make a code for olive.${stamp}@example.test` }).click();
  const code = (await sam.getByTestId("request-code").innerText()).trim();
  const href = (await sam.getByRole("link", { name: "Write the email" }).getAttribute("href"))!;
  expect(decodeURIComponent(href)).toContain(code);

  await visitor.goto("/sign-up", { waitUntil: "networkidle" });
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
