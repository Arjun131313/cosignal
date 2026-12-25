import { expect, test, type Page } from "@playwright/test";
import { openPart, openStep, sharedLoan } from "./loan";
import { approveTestLogins, isLocal, noA11yProblems, person, reportCard } from "./people";

/** Progress updates and reviews on a loan record, with made-up people on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

const scores = async (page: Page, n: string) => {
  const selects = page.getByRole("form", { name: "Write a review" }).getByRole("combobox");
  for (const s of await selects.all()) await s.selectOption(n);
};

let olly: Page, ines: Page, stan: Page;
let deal = "";

async function confirmStep(page: Page, pos: number) {
  await page.goto(deal, { waitUntil: "networkidle" });
  const m = await openStep(page, pos);
  await m.getByRole("radio", { name: "Confirm" }).check();
  await m.getByRole("button", { name: "Record" }).click();
  await expect(page.getByText(/^Recorded: .* The other side can see it now\.$/)).toBeVisible();
}

test("an operator and an investor join one loan record", async ({ browser }) => {
  test.setTimeout(120_000);
  [olly, ines, stan] = await Promise.all([
    person(browser, "Olly Operator", { roles: ["operator"], sandbox: true }),
    person(browser, "Ines Investor", { roles: ["investor"], sandbox: true }),
    person(browser, "Stan Staff", { staff: "admin" }),
  ]);
  deal = await sharedLoan(olly, ines, "Bridging loan (fictional)");
  await expect(ines.getByRole("form", { name: "Write a review" })).toHaveCount(0);
});

test("the other side is alerted about steps and messages, and can report one message", async () => {
  await olly.goto("/app/notifications");
  await expect(olly.getByText("The other side joined your loan record.", { exact: false })).toBeVisible();
  await olly.goto(`${deal}/messages`, { waitUntil: "networkidle" });
  for (const words of ["The survey is booked.", "Rude words (fictional)."]) {
    await olly.getByRole("form", { name: "Send a message" }).getByRole("textbox").fill(words);
    await olly.getByRole("button", { name: /send/i }).click();
    await expect(olly.getByRole("list", { name: "Conversation" }).getByText(words)).toBeVisible();
  }
  await expect(olly.getByText("Report this message")).toHaveCount(0);

  await ines.goto("/app/notifications");
  const alert = ines.getByRole("link", { name: "You have a new message about one of your loans." });
  await expect(alert).toHaveCount(1);
  await alert.click();
  const rude = ines.getByRole("list", { name: "Conversation" }).locator("li", { hasText: "Rude words (fictional)." });
  await rude.getByText("Report this message").click();
  await rude.getByLabel("What is wrong?").fill("Testing the message report (fictional).");
  await rude.getByRole("button", { name: "Send report" }).click();
  await expect(ines.getByText("Our staff will look at it.")).toBeVisible();
  await noA11yProblems(ines);

  await stan.goto("/admin/reports");
  const card = reportCard(stan, "Testing the message report (fictional).");
  await expect(card).toContainText("Rude words (fictional).");
  await card.getByLabel(/Your reason/).fill("Removed for the test.");
  await card.getByRole("button", { name: "Remove it" }).click();
  await expect(stan.getByText("Saved.", { exact: false })).toBeVisible();
  await olly.reload();
  await expect(olly.getByText("Our staff removed this message after a report.")).toBeVisible();
  await expect(olly.getByText("The survey is booked.")).toBeVisible();
  await expect(olly.getByText("Rude words (fictional).")).toHaveCount(0);
});

test("the operator posts an update and corrects it; the investor reads and reports it", async () => {
  await olly.goto(deal, { waitUntil: "networkidle" });
  await openPart(olly, "Updates");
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
  // The notification opens the part it is about.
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
  await ines.goto(`${deal}#updates`);
  await expect(ines.getByText("Our staff removed this wording.")).toBeVisible();
  await expect(ines.getByText("40% complete")).toBeVisible();
});

test("neither side reads a review until both are in; the low rating stays and shows on the profile", async () => {
  // A repayment cannot be confirmed until both sides have confirmed the transfer.
  await ines.goto(deal, { waitUntil: "networkidle" });
  const step = await openStep(ines, 9);
  await expect(step.getByText(/is not confirmed by both sides/)).toBeVisible();
  await expect(step.getByRole("radio", { name: "Confirm" })).toHaveCount(0);
  await confirmStep(ines, 5);
  await confirmStep(olly, 5);
  await confirmStep(ines, 9);
  await ines.reload({ waitUntil: "networkidle" });
  await expect(ines.getByRole("form", { name: "Write a review" })).toHaveCount(0);
  await confirmStep(olly, 9);
  await ines.reload({ waitUntil: "networkidle" });
  const form = ines.getByRole("form", { name: "Write a review" });
  await form.getByLabel("How did it go?").fill("Repaid in the end, but updates were slow to come.");
  await form.getByRole("button", { name: "Post review" }).click();
  await expect(form.getByText("Choose a rating from 1 to 5.")).toBeVisible();
  await form.getByLabel("2", { exact: true }).check();
  await form.getByRole("button", { name: "Post review" }).click();
  await expect(form.getByText("Give each point a score from 1 to 5.")).toBeVisible();
  await noA11yProblems(ines);
  await scores(ines, "2");
  await form.getByRole("button", { name: "Post review" }).click();
  await expect(ines.getByText("Your review is in")).toBeVisible();
  await expect(ines.getByText("2 out of 5")).toBeVisible();
  await expect(ines.getByRole("form", { name: "Write a review" })).toHaveCount(0);

  await olly.goto(deal, { waitUntil: "networkidle" });
  await expect(olly.getByText("has written a review of you")).toBeVisible();
  await expect(olly.locator("main").getByText("2 out of 5")).toHaveCount(0);
  expect(await olly.content()).not.toContain("updates were slow to come");
  await noA11yProblems(olly);
  const his = olly.getByRole("form", { name: "Write a review" });
  await his.getByLabel("How did it go?").fill("Quick to answer and clear about everything.");
  await scores(olly, "5");
  await his.getByLabel("5", { exact: true }).check();
  await his.getByRole("button", { name: "Post review" }).click();
  await expect(olly.getByText("2 out of 5")).toBeVisible();
  await expect(olly.getByText("Kept to the agreed terms")).toBeVisible();
  await olly.getByLabel("Your reply").fill("Fair point. We now post monthly.");
  await olly.getByRole("button", { name: "Send reply" }).click();
  await expect(olly.getByText("You replied")).toBeVisible();
  await expect(olly.getByRole("button", { name: "Send reply" })).toHaveCount(0);
  await noA11yProblems(olly);

  // Disputing the repayment afterwards does not take the review off the page.
  await olly.reload({ waitUntil: "networkidle" });
  const repaid = await openStep(olly, 9);
  await repaid.getByRole("radio", { name: "Dispute" }).check();
  await repaid.getByRole("textbox").fill("The interest was wrong (fictional).");
  await repaid.getByRole("button", { name: "Record" }).click();
  await expect(olly.getByText(/^Recorded: /)).toBeVisible();
  await ines.reload();
  await expect(ines.getByTestId("milestone-9").locator("[data-status]")).toHaveAttribute("data-status", "disputed");
  await expect(ines.getByText("2 out of 5")).toBeVisible();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const [d] = await (await fetch(`${url}/rest/v1/deals?select=operator_id&id=eq.${deal.split("/").pop()}`, { headers: { apikey: key, authorization: `Bearer ${key}` } })).json();
  approveTestLogins();
  await ines.goto(`/operators/${d.operator_id}`);
  await expect(ines.getByRole("list", { name: "Reviews" }).getByText("2 out of 5")).toBeVisible();
  // Her own name is in her menu; the page itself must not show it.
  await expect(ines.locator("main").getByText("Ines Investor")).toHaveCount(0);
  await noA11yProblems(ines);
});
