import { expect, test, type Page } from "@playwright/test";
import { approveTestLogins, isLocal, noA11yProblems, person, reportCard } from "./people";

/**
 * The private beta journey with made-up people, on the LOCAL copy:
 *   e2e-live/local/stack.sh start
 *   set -a; . /tmp/cosignal-local/env; set +a
 *   npx next build && npx next start --port 3200 &
 *   npx playwright test -c e2e-live local/
 */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

let owen: Page, ivy: Page, sam: Page, rae: Page;

const listing = () => sam.getByRole("region", { name: "Six-bed HMO, Long Eaton" });


test("four people sign in: a test operator, a test investor, staff, and a real investor", async ({ browser }) => {
  test.setTimeout(120_000);
  owen = await person(browser, "Owen Operator", { roles: ["operator"], sandbox: true });
  ivy = await person(browser, "Ivy Investor", { roles: ["investor"], sandbox: true });
  rae = await person(browser, "Rae Realmember", { roles: ["investor"] });
  sam = await person(browser, "Sam Staff", { staff: "admin" });
});

test("the operator saves a draft, is told what is missing, and sends it for checks", async () => {
  await owen.goto("/app/company", { waitUntil: "networkidle" });
  await owen.getByLabel(/company number/i).fill("ZZ000001");
  await owen.getByRole("button", { name: /check/i }).first().click();
  await expect(owen.getByText("ZZ000001").first()).toBeVisible();

  await owen.goto("/app/listings/new", { waitUntil: "networkidle" });
  await owen.getByLabel("Title").fill("Six-bed HMO, Long Eaton");
  await owen.getByLabel("Short description").fill("Guaranteed 12% returns.");
  await owen.getByLabel("Purchase price (£)").fill("£190,000");
  await owen.getByRole("button", { name: "Save and send for checks" }).click();
  await expect(owen.getByText("Your draft is saved. Fix the highlighted fields")).toBeVisible();
  await expect(owen.getByText(/Remove “.+” from the summary/)).toBeVisible();
  await noA11yProblems(owen);

  await owen.getByLabel("Short description").fill("A four-bed terrace converted into a licensed HMO.");
  await owen.getByLabel("Strategy").selectOption("HMO");
  await owen.getByLabel("Property type").selectOption("Terraced house");
  await owen.getByLabel("Region").selectOption("East Midlands");
  await owen.getByLabel("Town").fill("Long Eaton");
  await owen.getByLabel("Works budget (£)").fill("85000");
  await owen.getByLabel("Fees, finance and contingency (£)").fill("25,000");
  await owen.getByLabel("Expected finished value (£)").fill("380000");
  await owen.getByLabel("Your own money in the project (£)").fill("60000");
  await owen.getByLabel("Smallest loan considered (£)").fill("20000");
  await owen.getByLabel("Loan length (months)").fill("15");
  await owen.getByRole("button", { name: "Save and send for checks" }).click();
  await expect(owen).toHaveURL(/\/app\/listings\/[0-9a-f-]{36}$/);
  await expect(owen.getByText("Being checked", { exact: true })).toBeVisible();
  await expect(owen.getByText("£240,000").first()).toBeVisible();
  await owen.goto("/app/listings");
  await expect(owen.getByRole("list", { name: "Your listings" }).getByRole("listitem")).toHaveCount(1);
});

test("staff send it back, then publish it; the operator is told each time", async () => {
  await sam.goto("/admin/listings");
  await expect(listing().getByText("Test login with made-up details.")).toBeVisible();
  await noA11yProblems(sam);
  await listing().getByLabel(/What you checked/).fill("Please say how many bathrooms there are.");
  await listing().getByRole("button", { name: "Send back for changes" }).click();
  await expect(sam.getByText("Sent back.")).toBeVisible();

  await owen.goto("/app/notifications");
  await owen.getByRole("link", { name: "Staff sent your listing back with changes to make." }).click();
  await expect(owen.getByText("Please say how many bathrooms there are.").first()).toBeVisible();
  await owen.waitForLoadState("networkidle");
  await owen.getByLabel("Short description").fill("A four-bed terrace converted into a licensed HMO with three bathrooms.");
  await owen.getByRole("button", { name: "Save and send for checks" }).click();
  await expect(owen.getByText("Being checked", { exact: true })).toBeVisible();

  await sam.goto("/admin/listings");
  await listing().getByLabel(/What you checked/).fill("Wording and company match checked.");
  await listing().getByRole("button", { name: "Checked: publish" }).click();
  await expect(sam.getByText("Published. The operator has been told.")).toBeVisible();
});

test("the test investor sees it; a real investor does not, even with the address", async () => {
  approveTestLogins();
  await ivy.goto("/app/discover");
  await ivy.getByRole("link", { name: "Six-bed HMO, Long Eaton", exact: true }).click();
  await expect(ivy.getByRole("heading", { level: 1, name: "Six-bed HMO, Long Eaton" })).toBeVisible();
  await noA11yProblems(ivy);

  await rae.goto("/app/discover");
  await expect(rae.getByText("Real developments are not shown yet")).toBeVisible();
  await expect(rae.getByText("Six-bed HMO")).toHaveCount(0);
  await rae.goto(new URL(ivy.url()).pathname);
  await expect(rae.getByRole("heading", { name: "Six-bed HMO, Long Eaton" })).toHaveCount(0);
});

test("the investor reports it, and staff answer", async () => {
  await ivy.getByText("Report this listing").click();
  await ivy.getByLabel("What is wrong?").fill("The town looks wrong (fictional).");
  await ivy.getByRole("button", { name: "Send report" }).click();
  await expect(ivy.getByText("Our staff will look at it.")).toBeVisible();
  await sam.goto("/admin/reports");
  await expect(sam.getByText("The town looks wrong (fictional).")).toBeVisible();
  await noA11yProblems(sam);
  const card = reportCard(sam, "The town looks wrong (fictional).");
  await card.getByLabel(/Your reason/).fill("Checked: the town is right.");
  await card.getByRole("button", { name: "Leave it up" }).click();
  await expect(sam.getByText("Saved.")).toBeVisible();
  await ivy.goto("/app/notifications");
  await expect(ivy.getByText("Staff have looked at something you reported.")).toBeVisible();
});
