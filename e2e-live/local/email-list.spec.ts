import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { api, codeEmailedTo, emailsOn, isLocal, listSide, person } from "./people";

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
  await visitor.goto("/launch", { waitUntil: "networkidle" });
  // The email box is on the page itself, once, at the top.
  await expect(visitor.getByLabel("Your email")).toHaveCount(1);
  const top = visitor.locator("#join");
  // Who holds the address is the last thing on the page, and a link beside the form opens it.
  const notice = visitor.getByText("Example Person", { exact: false }).first();
  await expect(visitor.getByRole("main").locator("details").last().locator("summary")).toHaveText("Who holds your email address, and how we use it");
  await expect(top.getByText("Who holds your email address")).toHaveCount(0);
  await expect(notice).toBeHidden();
  await top.getByRole("link", { name: "How we use your email" }).click();
  await expect(notice).toBeInViewport();
  const email = `ada.${Date.now()}@example.test`;
  await top.getByLabel("Your email").fill(email);
  await top.getByRole("checkbox").check();
  await top.getByRole("button", { name: "Join the email list" }).click();
  await expect(top.getByText("Choose whether you are an investor or an operator.")).toBeVisible();
  // What they typed is still there.
  await expect(top.getByLabel("Your email")).toHaveValue(email);
  await top.getByRole("radio", { name: "An investor" }).check();
  const results = await new AxeBuilder({ page: visitor }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await top.getByRole("button", { name: "Join the email list" }).click();
  await expect(top.getByRole("heading", { name: "You are on the list as an investor" })).toBeFocused();
  // Kept as the side they chose, so later emails can go to the right people.
  expect(listSide(email)).toBe("lender");

  // Somebody whose address was typed in by another person is off in one press.
  await visitor.goto(`/early-access/leave#${codeEmailedTo(email, "list_welcome")}`, { waitUntil: "networkidle" });
  await visitor.getByRole("button", { name: "Take me off the list" }).click();
  await expect(visitor.getByText("Done. Your address is off our list.")).toBeVisible();
  expect(listSide(email)).toBe("");

  // The button under the operator benefits goes back up to the form and fills in the choice.
  await visitor.goto("/launch", { waitUntil: "networkidle" });
  await visitor.locator("label", { hasText: "For operators" }).click();
  await visitor.locator("#for-operators").getByRole("link", { name: "Join as a property operator" }).click();
  await expect(top.getByRole("radio", { name: "A property operator" })).toBeChecked();
  await expect(top.getByLabel("Your email")).toBeInViewport();
  const second = `olu.${Date.now()}@example.test`;
  await top.getByLabel("Your email").fill(second);
  await top.getByRole("checkbox").check();
  await top.getByRole("button", { name: "Join the email list" }).click();
  await expect(top.getByRole("heading", { name: "You are on the list as a property operator" })).toBeFocused();
  expect(listSide(second)).toBe("operator");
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
    await expect(visitor.getByRole("heading", { name: /^You are on the list as/ })).toBeFocused();
  };
  await join("/for-lenders", `ivy.${stamp}@example.test`);
  await join("/for-operators", `owen.${stamp}@example.test`);
  // Joining twice gives the same answer. Not from the homepage: it offers the
  // application form instead while that is open, and another journey opens it.
  await join("/for-lenders", `ivy.${stamp}@example.test`);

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
