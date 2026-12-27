import AxeBuilder from "@axe-core/playwright";
import { execFileSync } from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { expect, type Browser, type Page } from "@playwright/test";

/**
 * Made-up people for signed-in journeys against the LOCAL copy only
 * (e2e-live/local/stack.sh). Logins are created with the throwaway service
 * key, so this refuses to run against anything but localhost.
 */
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
export const isLocal = /^http:\/\/(localhost|127\.0\.0\.1):/.test(URL_) && Boolean(KEY);
export const PASSWORD = "Fictional-people-only-1";

export async function api(path: string, body: unknown, method = "POST") {
  if (!isLocal) throw new Error("Local copy only");
  const res = await fetch(`${URL_}${path}`, { method, headers: { apikey: KEY, authorization: `Bearer ${KEY}`, "content-type": "application/json", prefer: "return=minimal" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
export const insert = (table: string, row: unknown) => api(`/rest/v1/${table}`, row);

/**
 * Approves every test login as it stands now, straight in the local database. For journeys about something else:
 * verification.spec.ts goes through the real steps. Linking a company undoes an operator's checks, so call it after that.
 * Journeys run side by side, so people whose own journey starts unapproved are left alone unless named.
 */
const STARTS_UNAPPROVED = ["Vera Vetted", "Ina Investor", "Pat Proof", "Rae Reader", "Ora Newbuild"];
export function approveTestLogins(...names: string[]) {
  if (!isLocal) throw new Error("Local copy only");
  const sql = `
    create temp view made_up as select t.user_id from public.sandbox_members t join public.profiles p on p.id = t.user_id where p.full_name ${names.length ? "in" : "not in"} (${(names.length ? names : STARTS_UNAPPROVED).map((n) => `'${n}'`).join(", ")});
    insert into public.investor_profiles (user_id, experience, category, capital_band)
      select t.user_id, 'some', 'unsure', '10-50' from made_up t join public.member_roles r using (user_id) where r.role = 'investor' on conflict do nothing;
    insert into public.member_applications (user_id, role, state, decided_at)
      select t.user_id, r.role, 'approved', now() from made_up t join public.member_roles r using (user_id) where r.role in ('investor', 'operator')
      on conflict (user_id, role) do update set state = 'approved';
    insert into public.application_checks (application_id, kind, outcome, method, scope)
      select a.id, r.kind, 'passed', 'test', 'Made-up check for a test' from public.member_applications a join public.check_rules r using (role) join made_up using (user_id) where not r.automatic
      on conflict (application_id, kind) do update set outcome = 'passed', checked_at = now();`;
  execFileSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", "cosignal_local", "-c", sql], { env: { PGHOST: "/tmp", PGPORT: "54329", PGUSER: "postgres", ...process.env } });
}

/** The private code in the newest email of a kind waiting for an address. Nothing is really sent from the local copy. */
export function codeEmailedTo(address: string, kind: string): string {
  if (!isLocal || !/^[a-z0-9.@]+$/.test(address) || !/^[a-z_]+$/.test(kind)) throw new Error("Local copy only");
  const sql = `select details ->> 'code' from public.email_outbox where to_email = '${address}' and kind = '${kind}' order by created_at desc limit 1`;
  return execFileSync("psql", ["-X", "-A", "-t", "-d", "cosignal_local", "-c", sql], { env: { PGHOST: "/tmp", PGPORT: "54329", PGUSER: "postgres", ...process.env } }).toString().trim();
}
/** Which side somebody on the email list said they are on. */
export function listSide(address: string): string {
  if (!isLocal || !/^[a-z0-9.@]+$/.test(address)) throw new Error("Local copy only");
  const sql = `select side from public.discovery_waitlist where email = '${address}'`;
  return execFileSync("psql", ["-X", "-A", "-t", "-d", "cosignal_local", "-c", sql], { env: { PGHOST: "/tmp", PGPORT: "54329", PGUSER: "postgres", ...process.env } }).toString().trim();
}
/** Emails are queued only while this is on. Left on: other journeys are not affected by it. */
export const emailsOn = () => api("/rest/v1/platform_switches?key=eq.email_sending", { enabled: true }, "PATCH");

export function totp(secret: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.toUpperCase()].map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac("sha1", key).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

/** The authenticator key of each person who set up two-step sign-in, for journeys that sign in again. */
export const authenticatorKeys = new WeakMap<Page, string>();

/** Creates a login, signs in through the real pages and completes two-step sign-in where it is required. */
export async function person(browser: Browser, name: string, opts: { roles?: string[]; staff?: "admin" | "reviewer" | "support"; sandbox?: boolean }): Promise<Page> {
  const email = `${name.toLowerCase().replace(/\W+/g, ".")}.${Date.now()}@example.test`;
  const code = randomBytes(8).toString("hex").toUpperCase();
  await insert("beta_invites", { code_hash: createHash("sha256").update(code).digest("hex"), label: name, side: opts.roles?.[0] ?? "investor" });
  const user = await api("/auth/v1/admin/users", { email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: name, invite_code: code } });
  // The invitation gave the first role; staff hold none.
  if (opts.staff) {
    await api(`/rest/v1/member_roles?user_id=eq.${user.id}`, undefined, "DELETE");
    await insert("staff_roles", { user_id: user.id, role: opts.staff });
  }
  if ((opts.roles?.length ?? 0) > 1) await insert("member_roles", opts.roles!.slice(1).map((role) => ({ user_id: user.id, role })));
  if (opts.sandbox) await insert("sandbox_members", { user_id: user.id });
  const page = await (await browser.newContext()).newPage();
  page.setDefaultTimeout(15_000);
  const home = opts.staff ? "/admin" : "/app";
  await page.goto(`/sign-in?next=${home}`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  if (opts.staff || opts.roles?.includes("operator")) {
    await expect(page).toHaveURL(/step=enrol/);
    await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
    const secret = (await page.locator("code").first().innerText()).trim();
    authenticatorKeys.set(page, secret);
    await page.getByLabel("6-digit code").fill(totp(secret));
    await page.getByRole("button", { name: "Turn on two-step sign-in" }).click();
    await expect.poll(async () => !page.url().includes("step=enrol") || (await page.getByText("Two-step sign-in is on").count()) > 0).toBe(true);
    await page.goto(home);
  }
  // The path only: "/sign-in?next=/app" also ends in "/app".
  await expect(page).toHaveURL((url) => url.pathname === home);
  return page;
}

/** One report on the staff page. Other journeys may have reports waiting at the same time. */
export const reportCard = (staff: Page, reason: string) => staff.getByText(reason, { exact: true }).locator("xpath=..");

/** No accessibility problems. Next.js swaps the title while a page refreshes, so wait for one first; a page that never gets one still fails. */
export async function noA11yProblems(page: Page, exclude?: string) {
  await expect(page).toHaveTitle(/\S/);
  // Pages arrive in pieces: wait for the real one, not its placeholder.
  await expect(page.locator("h1").filter({ visible: true }).first()).toBeVisible();
  const axe = new AxeBuilder({ page });
  const { violations } = await (exclude ? axe.exclude(exclude) : axe).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
}
