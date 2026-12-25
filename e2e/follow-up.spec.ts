import { expect, test, type Page } from "@playwright/test";
import { view } from "./helpers";

// Phase 3: the tools that bring each side back between loans. All kept in this browser.

async function open(page: Page, path: string, clear = false) {
  await page.goto(path);
  if (clear) {
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
  }
  await page.waitForLoadState("networkidle");
}

test("an operator sees that nearly half falls due on one day, and prepares for it", async ({ page }) => {
  await open(page, "/demo/operator", true);
  await view(page, "calendar");
  const plan = page.getByTestId("repayment-plan");
  await expect(plan).toContainText("£230,000 of £490,000 falls due on 31 March 2027.");
  await expect(plan).toContainText("47% of everything you owe, to 2 investors, in 104 days");
  await expect(plan).toContainText("Next reminder 31 December 2026, 90 days before.");

  await plan.getByRole("button", { name: /Change show where the money will come from/ }).first().click();
  await plan.getByRole("button", { name: "Mark as done" }).click();
  await expect(plan.getByRole("alert")).toContainText("Say who is responsible");
  await plan.getByLabel("Who is responsible").fill("Hannah");
  await plan.getByRole("button", { name: "Mark as done" }).click();
  await expect(plan.getByRole("alert")).toContainText("what evidence you hold");
  await plan.getByLabel("Note").fill("Refinance offer dated 10 December 2026.");
  await plan.getByRole("button", { name: "Mark as done" }).click();
  await expect(plan).toContainText("Getting ready: 1 of 5 done");

  await open(page, "/demo/operator");
  await view(page, "calendar");
  await expect(plan).toContainText("Hannah: Refinance offer dated 10 December 2026.");
});

test("an operator keeps track of each investor conversation", async ({ page }) => {
  await open(page, "/demo/operator", true);
  await view(page, "enquiries");
  const list = page.getByTestId("conversations");
  const row = list.getByTestId("contact-INV-1D6");
  await row.getByLabel("Stage for Investor INV-1D6").selectOption("Talking");
  await row.getByText("Notes and reminder").click();
  await row.getByLabel("Add a note").fill("Wants the licence timetable before a visit.");
  await row.getByRole("button", { name: "Add the note" }).click();
  await row.getByLabel("Remind me on").fill("2026-12-10");
  await expect(row).toContainText("Follow up now, set for 10 December 2026");
  await expect(row.getByRole("list", { name: /History with/ })).toContainText("moved to talking");
  await list.getByLabel("Show", { exact: true }).selectOption("Talking");
  await expect(list.locator("> ul > li")).toHaveCount(1);
  await expect(list).not.toContainText(/balance/i);
});

test("an investor sees where the money is and chooses their notices", async ({ page }) => {
  await open(page, "/demo/investor", true);
  const money = page.getByTestId("exposure");
  await expect(money).toContainText("Fernhollow Homes Ltd£40,000 42%");
  await money.getByRole("button", { name: "Due back" }).click();
  await expect(money).toContainText("January to March 2027£25,000 26%");

  await view(page, "messages");
  const notices = page.getByTestId("notices");
  await expect(notices).toContainText("£25,000 is due back on 26 February 2027.");
  await notices.getByText("Choose what you hear about").click();
  await notices.getByLabel("Messages").selectOption("off");
  await expect(notices).not.toContainText("sent you a message");
  await expect(notices.getByLabel("Repayments coming up").locator("option", { hasText: "Off" })).toHaveCount(0);
  await notices.getByLabel("Project updates").selectOption("weekly");
  await expect(notices).toContainText("Summary for the week of 7 December 2026");
  await notices.getByRole("button", { name: "Mark all as read" }).click();
  await expect(notices).toContainText("All read");
  await open(page, "/demo/investor");
  await view(page, "messages");
  await expect(notices).toContainText("All read");
});

test("pricing keeps working, switched-off and planned features apart", async ({ page }) => {
  await page.goto("/pricing");
  for (const t of ["Works today", "Built, not switched on yet"]) await expect(page.getByText(t, { exact: true }).first()).toBeVisible();
  // The later plans are folded away. Only they have something planned.
  await page.locator("details", { hasText: "Planned, not built" }).first().locator("summary").click();
  await expect(page.getByText("Planned, not built", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("because billing is not built")).toBeVisible();
  // What each side needs to know beside the price.
  const terms = page.getByRole("region", { name: "Side by side" });
  for (const t of ["What we check first", "When you pay", "Changing plan", "When your membership ends", "What paying cannot do"]) await expect(terms.getByRole("rowheader", { name: t })).toBeVisible();
});
