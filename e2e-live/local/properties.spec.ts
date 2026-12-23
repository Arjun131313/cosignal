import { expect, test } from "@playwright/test";
import { sharedLoan } from "./loan";
import { isLocal, noA11yProblems, person, reportCard } from "./people";

test.skip(!isLocal, "local copy not running");

test("one update reaches every lender on a property, and no lender learns of another", async ({ browser }) => {
  test.setTimeout(180_000);
  const [pia, lou, max] = await Promise.all([person(browser, "Pia Garnet", { roles: ["operator"] }), person(browser, "Lou Birch", { roles: ["investor"] }), person(browser, "Max Cole", { roles: ["investor"] })]);
  const louLoan = await sharedLoan(pia, lou, "Mill Street, first loan");
  const maxLoan = await sharedLoan(pia, max, "Mill Street, second loan");

  await pia.goto("/app/properties", { waitUntil: "networkidle" });
  await pia.getByLabel("Name").fill("Six flats project");
  await pia.getByLabel("Town").fill("Leeds");
  await pia.getByRole("button", { name: "Add property" }).click();
  await expect(pia.getByRole("heading", { level: 1, name: "Six flats project" })).toBeVisible();
  const part = (name: string) => pia.getByRole("navigation", { name: "Parts of this property" }).getByRole("link", { name }).click();
  await part("Loans");
  for (const loan of ["Mill Street, first loan, Lou Birch", "Mill Street, second loan, Max Cole"]) {
    await pia.getByLabel("Add a loan you have already recorded").selectOption({ label: loan });
    await pia.getByRole("button", { name: "Add loan" }).click();
    await expect(pia.getByRole("list", { name: "Loans on this property" }).getByRole("link", { name: loan.split(", ").slice(0, 2).join(", ") })).toBeVisible();
  }
  await expect(pia.getByText("£50,000 recorded in total")).toBeVisible();

  await part("Updates");
  const send = async (percent: string, budget: string, spent: string, words: string) => {
    const form = pia.getByRole("form", { name: "Send an update" });
    await form.getByLabel("Work complete (%)").fill(percent);
    await form.getByLabel("Running late by (months)").fill("1");
    await form.getByLabel("Budget for the works (£)").fill(budget);
    await form.getByLabel("Spent so far (£)").fill(spent);
    await form.getByLabel("What has happened").fill(words);
    await form.getByRole("button", { name: "Send update" }).click();
  };
  await send("30", "90,000", "", "Strip-out finished. The steel arrived late.");
  await expect(pia.getByText("Enter both the budget and what has been spent")).toBeVisible();
  await send("30", "90,000", "40,000", "Strip-out finished. The steel arrived late.");
  await expect(pia.getByText("Sent. Each lender has been told.", { exact: false })).toBeVisible();
  await expect(pia.getByText("sent to 2 loans")).toBeVisible();
  await send("60", "100,000", "104,000", "Roof on and windows in, for more than planned.");
  await expect(pia.getByText("£4,000 over budget.")).toBeVisible();

  const newest = pia.getByRole("list", { name: "Updates sent" }).getByRole("listitem").first();
  await newest.getByText("Photos", { exact: true }).click();
  const photo = newest.getByRole("form", { name: "Add a photo" });
  await photo.getByLabel("Photo").setInputFiles({ name: "roof.png", mimeType: "image/png", buffer: await pia.screenshot() });
  await photo.getByLabel("What it shows").fill("The new roof");
  await photo.getByRole("button", { name: "Add photo" }).click();
  await expect(newest.getByRole("img", { name: "Photo: The new roof" })).toBeVisible();
  await noA11yProblems(pia);

  for (const [lender, loan] of [[lou, louLoan], [max, maxLoan]] as const) {
    await lender.goto(`${loan}#updates`);
    await lender.reload();
    await expect(lender.getByText("Roof on and windows in, for more than planned.")).toBeVisible();
    await expect(lender.getByTestId("budget")).toContainText("The first budget sent to this loan was £90,000.");
    const img = lender.getByRole("img", { name: "Photo: The new roof" });
    await img.scrollIntoViewIfNeeded(); // photos load when they come into view
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(100);
    await expect(lender.getByText("Six flats project")).toHaveCount(0);
  }
  await expect(max.locator("body")).not.toContainText("Lou Birch");
  await expect(max.locator("body")).not.toContainText("on one of your properties");
  await noA11yProblems(max);

  // A report on one copy takes the words and photo off every copy; the figures stay.
  const update = max.getByRole("list", { name: "Progress updates" }).getByRole("listitem").filter({ hasText: "60% complete" });
  await update.getByText("Report this update").click();
  await update.getByLabel("What is wrong?").fill("Photo shows a neighbour (fictional).");
  await update.getByRole("button", { name: "Send report" }).click();
  await expect(max.getByText("Our staff will look at it.")).toBeVisible();
  const staff = await person(browser, "Sal Staff", { staff: "admin" });
  await staff.goto("/admin/reports");
  const card = reportCard(staff, "Photo shows a neighbour (fictional).");
  const href = await card.getByRole("link", { name: "The new roof" }).getAttribute("href");
  expect((await staff.request.get(href!)).headers()["content-type"]).toBe("image/jpeg");
  await noA11yProblems(staff);
  await card.getByLabel(/Your reason/).fill("Personal details.");
  await card.getByRole("button", { name: "Remove it" }).click();
  await expect(staff.getByText("Saved.", { exact: false })).toBeVisible();
  expect((await staff.request.get(href!)).status()).toBe(404);
  await lou.goto(`${louLoan}#updates`);
  await lou.reload();
  await expect(lou.getByText("Roof on and windows in, for more than planned.")).toHaveCount(0);
  await expect(lou.getByText("A photo sent with this update was removed later.")).toBeVisible();
  await expect(lou.getByText("£4,000 over budget.")).toBeVisible();

  // Taking a loan off the property changes nothing for its lender.
  await pia.goto("/app/properties");
  await pia.getByRole("link", { name: "Six flats project" }).click();
  await part("Loans");
  await pia.getByRole("button", { name: /^Take off.*second loan/ }).click();
  await expect(pia.getByText("£25,000 recorded in total")).toBeVisible();
  await max.goto(`${maxLoan}#updates`);
  await max.reload();
  await expect(max.getByText("Strip-out finished. The steel arrived late.")).toBeVisible();
});
