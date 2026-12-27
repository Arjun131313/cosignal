import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import nightlyCleanUp from "../../netlify/functions/nightly-clean-up.mts";
import { draftListing, sendAndPublish } from "./listing";
import { sharedLoan } from "./loan";
import { PASSWORD, api, insert, isLocal, noA11yProblems, person } from "./people";

/** Downloading your data and closing an account, with made-up people on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

const TITLE = "Tannery flats (closing test)";
let cleo: Page, ivan: Page, sid: Page, nell: Page;
let deal = "";
let cleoEmail = "";
let fileLink = "";

const emailOf = async (page: Page) => {
  await page.goto("/app/profile");
  return (await page.getByText(/^Email: /).innerText()).match(/Email: (\S+@example\.test)/)![1];
};
/** Whether the sign-in service still holds this email address. */
const loginExists = async (email: string) => ((await api("/auth/v1/admin/users?per_page=1000", undefined, "GET")).users as { email: string }[]).some((u) => u.email === email);

async function closeAccount(page: Page, password: string) {
  const all = page.getByText("See what is deleted, what is kept, and close it");
  if (!(await page.getByLabel("Your password").isVisible())) await all.click();
  await page.getByLabel("Your password").fill(password);
  await page.getByLabel(/I understand this cannot be undone/).check();
  await page.getByRole("button", { name: "Close my account" }).click();
}

test("two people share a loan and an introduction", async ({ browser }) => {
  test.setTimeout(150_000);
  [cleo, ivan, sid, nell] = await Promise.all([
    person(browser, "Cleo Operator", { roles: ["operator"], sandbox: true }),
    person(browser, "Ivan Investor", { roles: ["investor"], sandbox: true }),
    person(browser, "Sid Staff", { staff: "admin" }),
    person(browser, "Nell Newcomer", { roles: ["operator"], sandbox: true }),
  ]);
  cleoEmail = await emailOf(cleo);
  deal = await sharedLoan(cleo, ivan, "Bridging loan for the closing test");
  await cleo.goto(`${deal}/messages`, { waitUntil: "networkidle" });
  await cleo.getByRole("textbox", { name: "Message" }).fill("The survey is booked for Tuesday.");
  await cleo.getByRole("button", { name: /send/i }).click();
  await expect(cleo.getByRole("list", { name: "Conversation" })).toContainText("The survey is booked");

  await draftListing(cleo, TITLE, "ZZ000004");
  await cleo.waitForLoadState("networkidle");
  const add = cleo.getByRole("form", { name: "Add a file" });
  await add.getByLabel("PDF, up to 10 MB").setInputFiles({ name: "valuation.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% fictional\n%%EOF\n") });
  await add.getByRole("button", { name: "Add file" }).click();
  const href = (await cleo.getByRole("link", { name: "valuation.pdf" }).getAttribute("href"))!;
  fileLink = (await cleo.request.get(href, { maxRedirects: 0 })).headers()["location"];
  expect((await fetch(fileLink)).status).toBe(200);
  await sendAndPublish(cleo, sid, TITLE);

  await ivan.goto("/app/discover");
  await ivan.getByRole("link", { name: TITLE, exact: true }).click();
  await ivan.waitForLoadState("networkidle");
  await ivan.getByLabel("Your note to the operator").fill("I would like to read the valuation first.");
  await ivan.getByRole("button", { name: "Ask for an introduction" }).click();
  await expect(ivan).toHaveURL(/\/app\/introductions\/[0-9a-f-]{36}$/);
});

test("a member downloads a copy to read and one for another service", async () => {
  await cleo.goto("/app/account/data", { waitUntil: "networkidle" });
  await noA11yProblems(cleo);
  const [page] = await Promise.all([cleo.waitForEvent("download"), cleo.getByRole("link", { name: "Download to read" }).click()]);
  expect(page.suggestedFilename()).toMatch(/^gablevest-my-data-\d{4}-\d\d-\d\d\.html$/);
  const html = await readFile(await page.path(), "utf8");
  for (const words of [cleoEmail, "Bridging loan for the closing test", "The survey is booked for Tuesday.", TITLE, "valuation.pdf", "ZZ000004"]) expect(html).toContain(words);
  // Not accepted yet, so the investor is still only a reference in the introduction.
  const [file] = await Promise.all([cleo.waitForEvent("download"), cleo.getByRole("link", { name: /another service/ }).click()]);
  const json = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(json.introductions[0]).toMatchObject({ other_side: null, development: TITLE });
  expect(json.loan_records[0].other_side).toBe("Ivan Investor");
  // Read the file as a person would.
  const reader = await cleo.context().newPage();
  await reader.setContent(html);
  await expect(reader.getByRole("heading", { name: "Loan records" })).toBeVisible();
  await noA11yProblems(reader);
  await reader.close();
  expect((await (await fetch(`${new URL(cleo.url()).origin}/app/account/data/download`, { redirect: "manual" })).text()).includes("Bridging")).toBe(false);
});

test("closing needs the password and the tick, and says what is kept", async () => {
  await cleo.goto("/app/account/data", { waitUntil: "networkidle" });
  await cleo.getByText("See what is deleted, what is kept, and close it").click();
  await expect(cleo.getByText("1 loan not yet confirmed as repaid by both of you")).toBeVisible();
  await expect(cleo.getByText(/^1 loan record you share with someone else/)).toBeVisible();
  await cleo.getByRole("button", { name: "Close my account" }).click();
  await expect(cleo.getByText("Tick the box to show you understand.")).toBeVisible();
  await noA11yProblems(cleo);
  await closeAccount(cleo, "not-the-password-1");
  await expect(cleo.getByText("That is not your password.")).toBeVisible();
  await cleo.goto("/app");
  await expect(cleo).toHaveURL(/\/app$/);
});

test("the account closes: signed out, cannot sign in, file and login gone", async ({ browser }) => {
  await cleo.goto("/app/account/data", { waitUntil: "networkidle" });
  const old = await cleo.context().storageState();
  await closeAccount(cleo, PASSWORD);
  await expect(cleo).toHaveURL(/\/account-closed$/);
  await expect(cleo.getByRole("heading", { name: "Your account is closed" })).toBeVisible();
  await cleo.goto("/app");
  await expect(cleo).toHaveURL(/\/sign-in/);
  await cleo.waitForLoadState("networkidle");
  await cleo.getByLabel("Email").fill(cleoEmail);
  await cleo.getByLabel("Password").fill(PASSWORD);
  await cleo.getByRole("button", { name: "Sign in" }).click();
  await expect(cleo.getByRole("alert").filter({ hasText: /\S/ }).first()).toBeVisible();
  await expect(cleo).toHaveURL(/\/sign-in/);
  // Another device that was still signed in is out too.
  const other = await (await browser.newContext({ storageState: old })).newPage();
  await other.goto(deal);
  await expect(other).toHaveURL(/\/sign-in/);
  expect((await fetch(fileLink)).ok).toBe(false);
  expect(await loginExists(cleoEmail)).toBe(false);
  // The address is free again, with a new invitation.
  const code = randomBytes(8).toString("hex").toUpperCase();
  await insert("beta_invites", { code_hash: createHash("sha256").update(code).digest("hex"), label: "Cleo again", side: "investor" });
  await api("/auth/v1/admin/users", { email: cleoEmail, password: PASSWORD, email_confirm: true, user_metadata: { full_name: "Cleo Again", invite_code: code } });
});

test("the other side keeps the record, without the name", async () => {
  await ivan.goto("/app/notifications");
  await ivan.getByRole("link", { name: /closed their account/ }).click();
  await expect(ivan).toHaveURL(new RegExp(`${deal}$`));
  await expect(ivan.getByText(/The operator closed their account on/)).toBeVisible();
  await expect(ivan.getByText("Former member").first()).toBeVisible();
  await expect(ivan.getByText("Cleo Operator")).toHaveCount(0);
  await noA11yProblems(ivan);
  await ivan.goto(`${deal}/messages`);
  await expect(ivan.getByText("The survey is booked for Tuesday.")).toBeVisible();
  await expect(ivan.getByText(/you can no longer send messages/)).toBeVisible();
  await expect(ivan.getByRole("button", { name: /send/i })).toHaveCount(0);
  await ivan.goto("/app/introductions?view=closed");
  await expect(ivan.getByText("Former member").first()).toBeVisible();
  await ivan.goto("/app/discover");
  await expect(ivan.getByRole("link", { name: TITLE, exact: true })).toHaveCount(0);
});

test("the same company cannot start again on a new account without staff", async () => {
  await nell.goto("/app/company", { waitUntil: "networkidle" });
  await nell.getByLabel(/company number/i).fill("ZZ000004");
  await nell.getByRole("button", { name: /check/i }).first().click();
  await expect(nell.getByText(/linked to another account before/)).toBeVisible();
});

test("someone with no loan records leaves nothing behind", async () => {
  const email = await emailOf(nell);
  await nell.goto("/app/account/data", { waitUntil: "networkidle" });
  await nell.getByText("See what is deleted, what is kept, and close it").click();
  await expect(nell.getByText("You have none.")).toBeVisible();
  await closeAccount(nell, PASSWORD);
  await expect(nell).toHaveURL(/\/account-closed$/);
  expect(await loginExists(email)).toBe(false);
  expect(await api("/rest/v1/profiles?full_name=eq.Nell%20Newcomer&select=id", undefined, "GET")).toEqual([]);
});

test("staff see the periods, all off, and the nightly job runs cleanly", async () => {
  await sid.goto("/admin");
  await sid.getByRole("navigation", { name: "Account" }).getByRole("link", { name: "Deleting old data" }).click();
  await expect(sid.getByText("Nothing is being deleted.")).toBeVisible();
  await expect(sid.getByRole("cell", { name: "Off", exact: true })).toHaveCount(17);
  await expect(sid.getByRole("cell", { name: "Not decided" })).toHaveCount(3);
  await noA11yProblems(sid);
  await nightlyCleanUp();
  await ivan.goto(deal);
  await expect(ivan.getByText("Former member").first()).toBeVisible();
});
