import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { api, codeEmailedTo, emailsOn, isLocal, person } from "./people";

test.skip(!isLocal || !process.env.EMAIL_LIST_OWNER, "local copy not running, or EMAIL_LIST_OWNER and EMAIL_LIST_CONTACT not set");

async function open(enabled: boolean) {
  await api("/rest/v1/platform_switches?key=eq.pilot_list", { enabled }, "PATCH");
  await api("/rest/v1/retention_periods?kind=eq.pilot_list", { enabled }, "PATCH");
}
test.afterEach(() => open(false));

test("somebody from an advert says which side they are on, and joins", async ({ browser }) => {
  await emailsOn();
  await open(true);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/launch?as=operator", { waitUntil: "networkidle" });
  await expect(visitor.getByRole("radio", { name: /property operator/ })).toBeChecked();
  await visitor.goto("/launch", { waitUntil: "networkidle" });
  // Nobody is counted as either until they say so.
  await expect(visitor.getByRole("radio", { checked: true })).toHaveCount(0);
  const email = `ada.${Date.now()}@example.test`;
  await visitor.getByLabel("Your email").fill(email);
  await visitor.getByRole("checkbox").check();
  await visitor.getByRole("button", { name: "Join the email list" }).click();
  await expect(visitor.getByText("Choose whether you are an investor or an operator.")).toBeVisible();
  await expect(visitor.getByLabel("Your email")).toHaveValue(email);
  await expect(visitor.getByRole("checkbox")).toBeChecked();
  await visitor.getByRole("radio", { name: /investor/ }).check();
  const results = await new AxeBuilder({ page: visitor }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await visitor.getByRole("button", { name: "Join the email list" }).click();
  await expect(visitor.getByRole("heading", { name: "Check your email" })).toBeFocused();
  await visitor.goto(`/early-access/confirm#${codeEmailedTo(email, "confirm_list")}`, { waitUntil: "networkidle" });
  await visitor.getByRole("button", { name: "Confirm" }).click();
  await expect(visitor.getByText("Confirmed. You are on the list.")).toBeVisible();
});

test("investors and operators join the email list, and staff copy it and take somebody off", async ({ browser }) => {
  test.setTimeout(120_000);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/early-access");
  await expect(visitor.getByRole("heading", { name: "The email list is not open yet" })).toBeVisible();
  await visitor.goto("/for-lenders", { waitUntil: "networkidle" });
  await expect(visitor.getByRole("link", { name: "Join the email list" })).toHaveCount(0);

  await emailsOn();
  await open(true);
  const stamp = Date.now();
  const join = async (from: string, email: string) => {
    await visitor.goto(from);
    await visitor.getByRole("link", { name: "Join the email list" }).click();
    await expect(visitor).toHaveURL(/early-access/);
    await visitor.waitForLoadState("networkidle");
    await visitor.getByText("Who holds your email address, and how we use it").click();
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
    await expect(visitor.getByRole("heading", { name: "Check your email" })).toBeFocused();
  };
  await join("/for-lenders", `ivy.${stamp}@example.test`);
  await join("/for-operators", `owen.${stamp}@example.test`);
  // Joining twice gives the same answer. Not from the homepage: it offers the
  // application form instead while that is open, and another journey opens it.
  await join("/for-lenders", `ivy.${stamp}@example.test`);

  // Nobody is on the list until they press Confirm.
  for (const who of ["ivy", "owen"]) {
    await visitor.goto(`/early-access/confirm#${codeEmailedTo(`${who}.${stamp}@example.test`, "confirm_list")}`, { waitUntil: "networkidle" });
    await visitor.getByRole("button", { name: "Confirm" }).click();
    await expect(visitor.getByText("Confirmed. You are on the list.")).toBeVisible();
    await visitor.goto("about:blank");
  }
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
