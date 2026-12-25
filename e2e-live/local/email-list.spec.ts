import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { api, isLocal, person } from "./people";

test.skip(!isLocal || !process.env.EMAIL_LIST_OWNER, "local copy not running, or EMAIL_LIST_OWNER and EMAIL_LIST_CONTACT not set");

async function open(enabled: boolean) {
  await api("/rest/v1/platform_switches?key=eq.pilot_list", { enabled }, "PATCH");
  await api("/rest/v1/retention_periods?kind=eq.pilot_list", { enabled }, "PATCH");
}
test.afterEach(() => open(false));

test("investors and operators join the email list, and staff copy it and take somebody off", async ({ browser }) => {
  test.setTimeout(120_000);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/early-access");
  await expect(visitor.getByRole("heading", { name: "The email list is not open yet" })).toBeVisible();
  await visitor.goto("/for-lenders", { waitUntil: "networkidle" });
  await expect(visitor.getByRole("link", { name: "Join the email list" })).toHaveCount(0);

  await open(true);
  const stamp = Date.now();
  const join = async (from: string, email: string) => {
    await visitor.goto(from);
    await visitor.getByRole("link", { name: "Join the email list" }).click();
    await expect(visitor).toHaveURL(/early-access/);
    await visitor.waitForLoadState("networkidle");
    await visitor.getByText("How we use your email address").click();
    await expect(visitor.getByText(process.env.EMAIL_LIST_OWNER!)).toBeVisible();
    await visitor.getByLabel("Your email").fill(email);
    await visitor.getByRole("button", { name: "Join the email list" }).click();
    await expect(visitor.getByText("Tick the box so we can email you.")).toBeVisible();
    // What they typed is still there.
    await expect(visitor.getByLabel("Your email")).toHaveValue(email);
    const results = await new AxeBuilder({ page: visitor }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
    await visitor.getByRole("checkbox").check();
    await visitor.getByRole("button", { name: "Join the email list" }).click();
    await expect(visitor.getByRole("heading", { name: "You are on the list" })).toBeFocused();
  };
  await join("/for-lenders", `ivy.${stamp}@example.test`);
  await join("/for-operators", `owen.${stamp}@example.test`);
  // Joining twice gives the same answer.
  await join("/#pilot", `ivy.${stamp}@example.test`);

  const sam = await person(browser, "Sam Lists", { staff: "admin" });
  await sam.goto("/admin/email-list", { waitUntil: "networkidle" });
  const copy = async () => {
    const [file] = await Promise.all([sam.waitForEvent("download"), sam.getByRole("link", { name: "Download the list" }).click()]);
    return (await readFile(await file.path(), "utf8")).split("\r\n").filter((l) => l.includes(String(stamp)));
  };
  const lines = await copy();
  expect(lines).toHaveLength(2);
  expect(lines[0]).toMatch(new RegExp(`^ivy\\.${stamp}@example\\.test,investor,`));
  expect(lines[1]).toMatch(new RegExp(`^owen\\.${stamp}@example\\.test,operator,`));

  await sam.getByLabel("Email address").fill(`ivy.${stamp}@example.test`);
  await sam.getByRole("button", { name: "Remove from the list" }).click();
  await expect(sam.getByText(/^Removed\./)).toBeVisible();
  expect(await copy()).toHaveLength(1);
});
