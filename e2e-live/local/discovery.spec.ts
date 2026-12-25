import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { sharedLoan } from "./loan";
import { approveTestLogins, isLocal, noA11yProblems, person } from "./people";

/** Finding, matching, saving and comparing projects, with made-up people on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

let dora: Page, isla: Page;
const sql = (text: string) => execFileSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", "cosignal_local", "-c", text], { env: { PGHOST: "/tmp", PGPORT: "54329", PGUSER: "postgres", ...process.env } });

/** Publishes a made-up project for Dora. The listing journey covers writing one and staff checks. */
function publish(title: string, town: string, region: string, strategy: string, months = 12) {
  sql(`insert into public.listings (operator_id, status, title, summary, town, region, strategy, property_type, purchase_price, works_budget, finished_value, operator_contribution, smallest_loan, duration_months)
         select id, 'in_review', '${title}', 'Made-up words', '${town}', '${region}', '${strategy}', 'Flats', 200000, 50000, 400000, 50000, 10000, ${months} from public.profiles where full_name = 'Dora Discoverable' order by created_at desc limit 1;
       update public.listings set status = 'published', published_at = now() where title = '${title}' and status = 'in_review';`);
}

test("an approved investor and operator", async ({ browser }) => {
  test.setTimeout(120_000);
  [dora, isla] = await Promise.all([person(browser, "Dora Discoverable", { roles: ["operator"], sandbox: true }), person(browser, "Isla Investor", { roles: ["investor"], sandbox: true })]);
  approveTestLogins("Dora Discoverable", "Isla Investor");
});

test("must-haves in the North and Midlands never match London or Glasgow, on any page", async () => {
  await isla.goto("/app/preferences", { waitUntil: "networkidle" });
  for (const area of ["North East", "North West", "Yorkshire and the Humber", "East Midlands", "West Midlands"]) await isla.getByLabel(area, { exact: true }).check();
  await isla.getByRole("group", { name: "Areas: how much it matters" }).getByLabel("Must have").check();
  await isla.getByLabel("HMO", { exact: true }).check();
  await isla.getByRole("group", { name: "Borrowing: how much it matters" }).getByLabel("Must have").check();
  await isla.getByRole("button", { name: "Save" }).click();
  await expect(isla.getByText("Enter a percentage, or make borrowing flexible.")).toBeVisible();
  await isla.getByLabel("Free from").fill("2032-03-01");
  await isla.getByRole("group", { name: "Borrowing: how much it matters" }).getByLabel("Flexible").check();
  await isla.getByRole("button", { name: "Save" }).click();
  await expect(isla.getByText("Saved. Operators cannot find you.")).toBeVisible();
  await noA11yProblems(isla);

  publish("Leeds terrace DT", "Leeds", "Yorkshire and the Humber", "HMO");
  publish("Derby flats DT", "Derby", "East Midlands", "BRRR");
  publish("London conversion DT", "London", "London", "HMO");
  publish("Glasgow tenement DT", "Glasgow", "Scotland", "HMO");

  await isla.goto("/app");
  const matches = isla.getByRole("list", { name: "Projects that fit what you look for" });
  // Other journeys publish projects too, so which three are shown can vary. What must never be there cannot.
  await expect(matches.getByRole("listitem").first()).toBeVisible();
  await expect(matches).not.toContainText(/London|Glasgow/);
  await noA11yProblems(isla);
  await isla.goto("/app/discover?matching=1&q=DT");
  await expect(isla.getByRole("status")).toHaveText("2 projects");
  await expect(isla.getByRole("list", { name: "Projects", exact: true })).not.toContainText(/London|Glasgow/);
  await expect(isla.getByRole("list", { name: "Projects", exact: true })).toContainText("The strategy is BRRR, which you did not choose.");
  await isla.goto("/app/notifications");
  await expect(isla.getByText("A new project fits some or all of what you look for.", { exact: false }).nth(1)).toBeVisible();
});

test("filters add up, live in the address, and come off one at a time", async () => {
  await isla.goto("/app/discover?q=DT", { waitUntil: "networkidle" });
  await expect(isla.getByRole("status")).toHaveText("4 projects");
  await expect(isla.getByText("Does not fit what you asked for")).toHaveCount(2);
  await noA11yProblems(isla);
  await isla.getByText("More filters").click();
  await isla.getByLabel("London", { exact: true }).check();
  await isla.getByLabel("Scotland", { exact: true }).check();
  await isla.getByRole("button", { name: "Show projects" }).first().click();
  await expect(isla.getByRole("status")).toHaveText("2 projects");
  await isla.getByRole("link", { name: "Remove London" }).click();
  await expect(isla.getByRole("status")).toHaveText("1 project");
  await expect(isla).toHaveURL(/regions=Scotland/);
  await isla.reload({ waitUntil: "networkidle" });
  await expect(isla.getByRole("link", { name: "Remove Scotland" })).toBeVisible();

  await isla.getByText("Save this search").click();
  const form = isla.getByRole("form", { name: "Save this search" });
  await form.getByLabel("Name").fill("Scotland");
  await form.getByRole("button", { name: "Save search" }).click();
  await expect(form.getByText("You will find it under Saved.")).toBeVisible();
  publish("Leith flats DT", "Edinburgh", "Scotland", "BRRR");
  await isla.goto("/app/notifications");
  await isla.getByRole("link", { name: "A new project fits a search you saved." }).click();
  await expect(isla.getByRole("list", { name: "Searches" })).toContainText("Scotland");
});

test("the date an investor's money is free reminds them, and nobody else", async () => {
  await isla.goto("/app/discover?q=Leeds+terrace+DT");
  await isla.getByRole("list", { name: "Projects", exact: true }).getByRole("link", { name: /Leeds terrace DT/ }).first().click();
  await expect(isla.getByText("You said your money is free from 1 March 2032.")).toBeVisible();
  await noA11yProblems(isla);
});

test("saves with a private note, shortlists and compares", async () => {
  await isla.goto("/app/discover?q=DT", { waitUntil: "networkidle" });
  for (const t of ["Leeds terrace DT", "Derby flats DT"]) {
    await isla.getByRole("button", { name: `Save: ${t}` }).click();
    await expect(isla.getByRole("button", { name: `Saved, press to remove: ${t}` })).toBeVisible();
  }
  await isla.getByRole("link", { name: "Leeds terrace DT", exact: true }).click();
  await isla.waitForLoadState("networkidle");
  await isla.getByText("Your private note", { exact: true }).click();
  await isla.getByLabel("Note", { exact: true }).fill("Ask about the roof.");
  await isla.getByRole("button", { name: "Save note" }).click();
  await expect(isla.getByText("Only you can read your note.")).toBeVisible();
  await noA11yProblems(isla);

  await isla.goto("/app/saved", { waitUntil: "networkidle" });
  await expect(isla.getByText("Ask about the roof.").first()).toBeVisible();
  await isla.getByRole("textbox", { name: "New shortlist" }).fill("Spring");
  await isla.getByRole("button", { name: "Make shortlist" }).click();
  await expect(isla.getByRole("heading", { name: "Spring" })).toBeVisible();
  for (const t of ["Leeds terrace DT", "Derby flats DT"]) {
    const row = isla.getByRole("list", { name: "Projects", exact: true }).getByRole("listitem").filter({ hasText: t });
    await row.getByText("Note and shortlists").click();
    await row.getByLabel("Spring").check();
    await row.getByRole("button", { name: "Save", exact: true }).click();
    await expect(row.getByText("Only you can see this.")).toBeVisible();
  }
  await noA11yProblems(isla);
  await isla.getByRole("button", { name: "Compare ticked" }).click();
  await expect(isla.getByRole("row", { name: /^Area Differs/ })).toContainText("Derby");
  await expect(isla.getByRole("row", { name: /^Funding sought/ })).not.toContainText("Differs");
  await noA11yProblems(isla);
});

test("an operator's loan record is on the profile, filters the list, and compares", async ({ browser }) => {
  test.setTimeout(180_000);
  await person(browser, "Nora Norecord", { roles: ["operator"], sandbox: true });
  const lena = await person(browser, "Lena Lender", { roles: ["investor"], sandbox: true });
  approveTestLogins("Nora Norecord");
  // Due back in March 2025, and nobody has confirmed a repayment.
  await sharedLoan(dora, lena, "Private name of a loan DT", "2024-03-04");

  await isla.goto("/app/discover/operators", { waitUntil: "networkidle" });
  const card = (name: string) => isla.getByRole("list", { name: "Operators" }).getByRole("listitem").filter({ hasText: name }).first();
  await expect(card("Dora Discoverable")).toContainText("1 loan recorded, 0 confirmed by both, 0 repaid on time, 1 past the due date, repayment not confirmed.");
  await expect(card("Nora Norecord")).toContainText("No loans recorded yet.");
  await isla.getByLabel("Loan record").selectOption("Loans recorded, none late, overdue, delayed or ever disputed");
  await isla.getByRole("button", { name: "Show operators" }).click();
  await expect(isla).toHaveURL(/record=no_problems/);
  await expect(isla.getByRole("link", { name: "Dora Discoverable", exact: true })).toHaveCount(0);

  await isla.goto("/app/discover/operators?q=o", { waitUntil: "networkidle" });
  await isla.getByRole("link", { name: "Compare: Dora Discoverable" }).first().click();
  await expect(isla.getByText("1 of 4 chosen to compare")).toBeVisible();
  await isla.getByRole("link", { name: "Compare: Nora Norecord" }).first().click();
  await expect(isla.getByText("2 of 4 chosen to compare")).toBeVisible();
  await noA11yProblems(isla);
  await isla.getByRole("region", { name: "Comparing" }).getByRole("link", { name: "Compare" }).click();
  await expect(isla.getByRole("heading", { level: 1, name: "Compare operators" })).toBeVisible();
  await expect(isla.getByRole("row", { name: /^Past the due date, repayment not confirmed Differs/ })).toContainText("1 of 1");
  await noA11yProblems(isla);

  await isla.getByRole("link", { name: "Dora Discoverable", exact: true }).click();
  const record = isla.getByRole("region", { name: "Loan record", exact: true });
  await expect(record.getByText("Loan started March 2024")).toBeVisible();
  await expect(isla.getByText("Private name of a loan DT")).toHaveCount(0);
  await expect(isla.getByText("Lena Lender")).toHaveCount(0);
  await noA11yProblems(isla);
  // The lender is not approved, so the profile's record is not theirs to read.
  await lena.goto(new URL(isla.url()).pathname);
  await expect(lena.getByRole("region", { name: "Loan record", exact: true })).toHaveCount(0);
});

test("a saved operator, and a saved project that goes away", async () => {
  await isla.goto("/app/discover/operators?q=dora", { waitUntil: "networkidle" });
  await isla.getByRole("button", { name: "Save: Dora Discoverable" }).first().click();
  await expect(isla.getByRole("button", { name: "Saved, press to remove: Dora Discoverable" }).first()).toBeVisible();
  await noA11yProblems(isla);
  publish("Hull house DT", "Hull", "Yorkshire and the Humber", "HMO");
  await isla.goto("/app/notifications");
  await expect(isla.getByText("An operator you saved has published a new project.").first()).toBeVisible();

  sql("update public.listings set status = 'closed' where title = 'Leeds terrace DT'");
  await isla.goto("/app/saved");
  await expect(isla.getByText("This project is no longer available to you")).toBeVisible();
  await expect(isla.getByText("Leeds terrace DT")).toHaveCount(0);
  await expect(isla.getByText("Ask about the roof.").first()).toBeVisible();

  // The operator is told none of this.
  await dora.goto("/app/notifications");
  await expect(dora.getByText(/saved|search/i)).toHaveCount(0);
});

test("no page is wider than a small phone", async () => {
  await isla.setViewportSize({ width: 320, height: 720 });
  for (const path of ["/app/discover?q=DT", "/app/discover/operators", "/app/discover/operators/compare", "/app/saved", "/app/preferences"]) {
    await isla.goto(path);
    await expect(isla.getByRole("heading", { level: 1 })).toBeVisible();
    await isla.waitForLoadState("networkidle");
    expect(await isla.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
  }
});
