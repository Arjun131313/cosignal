import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { PASSWORD, api, isLocal, noA11yProblems, person } from "./people";

/** Devices, corrections, membership and the staff pages behind them, with made-up people on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
const sql = (text: string) =>
  execFileSync("psql", ["-X", "-A", "-t", "-q", "-v", "ON_ERROR_STOP=1", "-d", "cosignal_local", "-c", text], { env: { PGHOST: "/tmp", PGPORT: "54329", PGUSER: "postgres", ...process.env } }).toString().trim();

test("a member sees each device, signs one out, and tells staff about one they do not know", async ({ browser }) => {
  const [ada, sue] = await Promise.all([person(browser, "Ada Devices", { roles: ["investor"] }), person(browser, "Sue Settings", { staff: "admin" })]);
  await ada.goto("/app/profile");
  const email = (await ada.getByText(/@example\.test/).innerText()).match(/[^\s:]+@example\.test/)![0];
  const phone = await (await browser.newContext({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1" })).newPage();
  await phone.goto("/sign-in", { waitUntil: "networkidle" });
  await phone.getByLabel("Email").fill(email);
  await phone.getByLabel("Password").fill(PASSWORD);
  await phone.getByRole("button", { name: "Sign in" }).click();
  await expect(phone).toHaveURL(/\/app/);
  await expect(phone.getByRole("button", { name: "Sign out" })).toBeVisible();

  await ada.goto("/app/notifications");
  await expect(ada.getByText("Somebody signed in to your account from a kind of device we had not seen in the last 90 days.")).toBeVisible();
  await ada.goto("/app/account/security", { waitUntil: "networkidle" });
  const devices = ada.getByRole("list", { name: "Where you are signed in" });
  await expect(devices.getByRole("listitem")).toHaveCount(2);
  await expect(devices).toContainText("(this device)");
  await noA11yProblems(ada);
  await devices.getByRole("button", { name: "Sign out" }).click();
  await expect(devices.getByRole("listitem")).toHaveCount(1);
  await expect(ada.getByText("Sign-ins in the last 90 days that have ended")).toBeVisible();
  // The other device is out the next time it opens a page.
  await phone.goto("/app/deals");
  await expect(phone).toHaveURL(/\/sign-in/);

  await ada.getByRole("link", { name: "Tell our staff" }).click();
  await expect(ada.getByLabel("What is it about?")).toHaveValue("security");
  await ada.getByLabel("Your message").fill("I did not sign in on a phone (fictional).");
  await ada.getByRole("button", { name: "Send" }).click();
  const ref = (await ada.getByRole("list", { name: "What you have sent" }).innerText()).match(/HLP-[0-9A-Z]{8}/)![0];
  await sue.goto("/admin/help", { waitUntil: "networkidle" });
  const deal = sue.getByRole("form", { name: `Who deals with ${ref}` });
  await expect(deal.getByLabel("Priority")).toHaveValue("high");
  await deal.getByLabel("Who will answer").selectOption({ label: "Sue Settings" });
  await deal.getByRole("button", { name: "Save" }).click();
  await expect(deal.getByText("Saved.")).toBeVisible();
  await noA11yProblems(sue);

  await ada.goto("/app/account/data");
  await ada.getByRole("link", { name: "Ask us to correct something" }).click();
  await expect(ada.getByLabel("What is it about?")).toHaveValue("correction");
  await ada.goto("/app/account/emails");
  await expect(ada.getByRole("heading", { name: "Muted conversations" })).toBeVisible();
  await ada.getByLabel("Once a week").check();
  await ada.getByRole("button", { name: "Save" }).click();
  await expect(ada.getByText("Saved.")).toBeVisible();
  await ada.reload();
  await expect(ada.getByLabel("Once a week")).toBeChecked();
  // An investor never pays, so has no membership page.
  await ada.goto("/app/account/membership");
  await expect(ada).toHaveURL(/\/app\/profile$/);

  await ada.goto("/app/account/security", { waitUntil: "networkidle" });
  await ada.getByRole("button", { name: "Sign out everywhere, including here" }).click();
  await expect(ada).toHaveURL(/\/sign-in/);
});

test("an operator pays nothing today, and can cancel a membership once there is one", async ({ browser }) => {
  const [otto, sue] = await Promise.all([person(browser, "Otto Membership", { roles: ["operator"] }), person(browser, "Sid Settings", { staff: "admin" })]);
  await otto.goto("/app/account/membership", { waitUntil: "networkidle" });
  await expect(otto.getByText("Nothing to pay")).toBeVisible();
  await expect(otto.getByText("for as long as they stay subscribed without a break")).toBeVisible();
  await noA11yProblems(otto);

  // As if the payment company had confirmed a first payment. No payment company is connected.
  const id = sql("insert into public.memberships (user_id, plan, monthly_pence, trial_days) select id, 'founding', 4000, 7 from public.profiles where full_name = 'Otto Membership' order by created_at desc limit 1 returning id");
  const event = (key: string, kind: string, details: object) => api("/rest/v1/rpc/apply_billing_event", { p_event_id: `test:${id}:${key}`, p_membership: id, p_kind: kind, p_at: new Date().toISOString(), p_details: details });
  const until = new Date(Date.now() + 30 * 86_400_000).toISOString();
  await event("1", "paid", { invoice: `TEST-${id.slice(0, 8)}`, net_pence: 4000, vat_pence: 800, until });
  await otto.reload({ waitUntil: "networkidle" });
  await expect(otto.getByTestId("membership-now")).toContainText("You pay £40 a month before any VAT. Your next payment is due on");
  await expect(otto.getByRole("cell", { name: "£48" })).toBeVisible();
  await otto.getByText("Cancel", { exact: true }).click();
  await otto.getByRole("button", { name: "Cancel my membership" }).click();
  await expect(otto.getByTestId("membership-now")).toContainText("You have cancelled. Your membership runs until");
  await otto.getByRole("button", { name: "Keep my membership" }).click();
  await expect(otto.getByTestId("membership-now")).toContainText("You pay £40 a month");
  await noA11yProblems(otto);

  await sue.goto("/admin/memberships");
  await expect(sue.getByRole("row", { name: /Otto Membership/ }).first()).toContainText("Founding operator");
  await noA11yProblems(sue);
  await sue.goto("/admin/numbers");
  await expect(sue.getByText("Meaningful connections", { exact: true })).toBeVisible();
  await noA11yProblems(sue);
});
