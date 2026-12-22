import { expect, test, type Page } from "@playwright/test";
import { isLocal, noA11yProblems, person, reportCard } from "./people";

/** Progress updates and reviews on a loan record, with made-up people on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

let olly: Page, ines: Page, stan: Page;
let deal = "";

async function terms(page: Page) {
  await page.getByLabel("Amount lent (£)").fill("25000");
  await page.getByLabel("Interest rate agreed (% a year)").fill("9.5");
  await page.getByLabel("Term (months)").fill("12");
  await page.getByLabel("Start date").fill("2026-03-03");
}
async function confirmRepaid(page: Page) {
  await page.goto(deal, { waitUntil: "networkidle" });
  const m = page.getByTestId("milestone-9");
  await m.getByText("Update this milestone").click();
  await m.getByLabel("Confirm").check();
  await m.getByRole("button", { name: "Record" }).click();
  await expect(m.getByText("Recorded. The other side can see it now.")).toBeVisible();
}

test("an operator and an investor join one loan record", async ({ browser }) => {
  test.setTimeout(120_000);
  [olly, ines, stan] = await Promise.all([
    person(browser, "Olly Operator", { roles: ["operator"], sandbox: true }),
    person(browser, "Ines Investor", { roles: ["investor"], sandbox: true }),
    person(browser, "Stan Staff", { staff: "admin" }),
  ]);
  await olly.goto("/app/deals/new", { waitUntil: "networkidle" });
  await olly.getByLabel("Name for this loan").fill("Bridging loan (fictional)");
  await terms(olly);
  await olly.getByRole("button", { name: "Start the record and get a code" }).click();
  const code = (await olly.getByTestId("invite-code").innerText()).trim();
  await ines.goto("/app/deals/join", { waitUntil: "networkidle" });
  await ines.getByLabel("Code from the other party").fill(code);
  await terms(ines);
  await ines.getByRole("button", { name: "Join the loan record" }).click();
  await expect(ines).toHaveURL(/\/app\/deals\/[0-9a-f-]{36}$/);
  deal = new URL(ines.url()).pathname;
  await expect(ines.getByText("Reviews open once you have both confirmed")).toBeVisible();
});

test("the operator posts an update and corrects it; the investor reads and reports it", async () => {
  await olly.goto(deal, { waitUntil: "networkidle" });
  const post = olly.getByRole("form", { name: "Post an update" });
  await post.getByLabel("Work complete (%)").fill("40");
  await post.getByLabel("Running late by (months)").fill("2");
  await post.getByLabel("What has happened").fill("The roof is on. Windows are two months late.");
  await post.getByRole("button", { name: "Post update" }).click();
  await expect(olly.getByText("40% complete")).toBeVisible();
  await post.getByLabel("Work complete (%)").fill("30");
  await post.getByLabel("What has happened").fill("Trying to go backwards with this one.");
  await post.getByRole("button", { name: "Post update" }).click();
  await expect(post.getByText("Progress cannot go below the last update (40%)")).toBeVisible();
  await olly.getByText("Correct this update").click();
  await olly.getByLabel("What should it have said?").fill("Windows are three months late.");
  await olly.getByRole("button", { name: "Add correction" }).click();
  await expect(olly.getByRole("list", { name: "Progress updates" }).getByText("Windows are three months late.")).toBeVisible();

  await ines.goto("/app/notifications");
  await ines.getByRole("link", { name: /progress update/ }).first().click();
  await expect(ines.getByText("2 months late", { exact: false }).first()).toBeVisible();
  await noA11yProblems(ines);
  const report = ines.locator("details", { hasText: "Report this update" });
  await report.getByText("Report this update").click();
  await report.getByLabel("What is wrong?").fill("Testing the update report (fictional).");
  await report.getByRole("button", { name: "Send report" }).click();
  await expect(ines.getByText("Our staff will look at it.")).toBeVisible();
  await stan.goto("/admin/reports");
  const card = reportCard(stan, "Testing the update report (fictional).");
  await card.getByLabel(/Your reason/).fill("Removed for the test.");
  await card.getByRole("button", { name: "Remove it" }).click();
  await expect(stan.getByText("Saved.")).toBeVisible();
  await ines.goto(deal);
  await expect(ines.getByText("Our staff removed the wording after a report.")).toBeVisible();
  await expect(ines.getByText("40% complete")).toBeVisible();
});

test("reviews open after both confirm repayment; the low rating stays and shows on the profile", async () => {
  await confirmRepaid(ines);
  await ines.reload({ waitUntil: "networkidle" });
  await expect(ines.getByRole("form", { name: "Write a review" })).toHaveCount(0);
  await confirmRepaid(olly);
  await ines.reload({ waitUntil: "networkidle" });
  const form = ines.getByRole("form", { name: "Write a review" });
  await form.getByLabel("How did it go?").fill("Repaid in the end, but updates were slow to come.");
  await form.getByRole("button", { name: "Post review" }).click();
  await expect(form.getByText("Choose a rating from 1 to 5.")).toBeVisible();
  await form.getByLabel("2", { exact: true }).check();
  await form.getByRole("button", { name: "Post review" }).click();
  await expect(ines.getByText("2 out of 5")).toBeVisible();
  await expect(ines.getByRole("form", { name: "Write a review" })).toHaveCount(0);

  await olly.goto(deal, { waitUntil: "networkidle" });
  await olly.getByLabel("Your reply").fill("Fair point. We now post monthly.");
  await olly.getByRole("button", { name: "Send reply" }).click();
  await expect(olly.getByText("You replied")).toBeVisible();
  await expect(olly.getByRole("button", { name: "Send reply" })).toHaveCount(0);
  await noA11yProblems(olly);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const [d] = await (await fetch(`${url}/rest/v1/deals?select=operator_id&id=eq.${deal.split("/").pop()}`, { headers: { apikey: key, authorization: `Bearer ${key}` } })).json();
  await ines.goto(`/operators/${d.operator_id}`);
  await expect(ines.getByRole("list", { name: "Reviews" }).getByText("2 out of 5")).toBeVisible();
  // Her own name is in her menu; the page itself must not show it.
  await expect(ines.locator("main").getByText("Ines Investor")).toHaveCount(0);
  await noA11yProblems(ines);
});
