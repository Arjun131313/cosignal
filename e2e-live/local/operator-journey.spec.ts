import { expect, test } from "@playwright/test";
import { approveTestLogins, isLocal, noA11yProblems, person } from "./people";

/**
 * The operator's way in, from an empty account to being found: business, profile, a past project, application, checks by
 * two members of staff, and only then a profile an approved investor can open. Made-up people on the LOCAL copy.
 */
test.skip(!isLocal, "local copy not running");

test("an operator cannot be found until two members of staff have checked and approved them", async ({ browser }) => {
  test.setTimeout(180_000);
  const [ora, inga, rory, adele] = await Promise.all([
    person(browser, "Ora Newbuild", { roles: ["operator"], sandbox: true }),
    person(browser, "Inga Lender", { roles: ["investor"], sandbox: true }),
    person(browser, "Rory Reviewer", { staff: "reviewer" }),
    person(browser, "Adele Admin", { staff: "admin" }),
  ]);
  approveTestLogins("Inga Lender");

  await test.step("business, profile and a past project", async () => {
    await ora.goto("/app/company", { waitUntil: "networkidle" });
    await ora.getByLabel(/^Sole trader/).check();
    await ora.getByLabel("Trading name").fill("Newbuild Homes (fictional)");
    await ora.getByLabel("Business address").fill("1 Made Up Street, Leeds, ZZ1 1ZZ");
    await ora.getByLabel("Trading since (year)").fill("2016");
    await ora.getByRole("button", { name: "Save business details" }).click();
    await expect(ora.getByTestId("scoped-badge")).toContainText("no Companies House record to check");
    await ora.goto("/app/profile", { waitUntil: "networkidle" });
    await ora.getByLabel("Country").fill("United Kingdom");
    await ora.getByLabel("Town or city").fill("Leeds");
    await ora.getByLabel("About you").fill("Fictional: two HMO conversions a year.");
    await ora.getByRole("button", { name: "Save profile" }).click();
    await expect(ora.getByText("Leeds").or(ora.getByText(/saved/i)).first()).toBeVisible();
    await ora.goto("/app/projects/new", { waitUntil: "networkidle" });
    await ora.getByLabel("Name", { exact: true }).fill("Chapel flats (fictional)");
    await ora.getByLabel("Strategy").selectOption({ index: 1 });
    await ora.getByLabel("Property type").selectOption({ index: 1 });
    await ora.getByLabel("Town").fill("Leeds");
    await ora.getByLabel("Region").selectOption({ index: 1 });
    await ora.getByLabel("Month started").fill("2022-01");
    await ora.getByLabel("Month finished").fill("2023-06");
    await ora.getByLabel("Bought for (£)").fill("180,000");
    await ora.getByLabel("Works (£)").fill("95,000");
    await ora.getByLabel("Other costs (£)").fill("20,000");
    await ora.getByLabel("At the end it was").selectOption("sold");
    await ora.getByLabel(/Sale price/).fill("320,000");
    await ora.getByLabel(/^This is accurate/).check();
    await ora.getByRole("button", { name: "Add to my profile" }).click();
    await ora.goto("/app/projects");
    await expect(ora.getByText("Chapel flats (fictional)").first()).toBeVisible();
  });

  const profile = await test.step("the application", async () => {
    await ora.goto("/app/verification", { waitUntil: "networkidle" });
    await ora.getByLabel("Full legal name").fill("Ora Newbuild");
    await ora.getByLabel("Phone number").fill("+44 7700 900456");
    await ora.getByLabel("Country you live in").fill("United Kingdom");
    await ora.getByLabel("Home address").fill("1 Made Up Street, Leeds");
    await ora.getByRole("button", { name: "Save details" }).click();
    await expect(ora.getByText("Ready to send")).toBeVisible();
    await ora.getByLabel(/My details are true/).check();
    await ora.getByRole("button", { name: "Send application" }).click();
    await expect(ora.getByText(/Reference APP-/)).toBeVisible();
    await noA11yProblems(ora);
    await rory.goto("/admin/applications");
    return (await rory.getByRole("list", { name: "To work on" }).getByRole("link", { name: "Ora Newbuild" }).first().getAttribute("href"))!;
  });

  // An approved investor looks before the operator is approved: nothing is found.
  await inga.goto("/app/discover/operators?q=Ora+Newbuild");
  await expect(inga.getByRole("status").filter({ hasText: "0 operators" })).toBeVisible();

  await test.step("staff check; a second person approves", async () => {
    await rory.goto(profile, { waitUntil: "networkidle" });
    await rory.getByRole("button", { name: "Take this" }).click();
    const record = rory.getByRole("form", { name: "Record a check" });
    const options = (await record.getByLabel("Check", { exact: true }).locator("option").allInnerTexts()).filter((o) => /phone|identity|business|authority|past projects/i.test(o));
    expect(options).toHaveLength(5);
    for (const [i, label] of options.entries()) {
      await record.getByLabel("Check", { exact: true }).selectOption({ label });
      await record.getByLabel("How", { exact: true }).selectOption("test");
      await record.getByLabel("Result", { exact: true }).selectOption("passed");
      await record.getByLabel("What you looked at").fill("Made-up evidence.");
      await record.getByRole("button", { name: "Record check" }).click();
      await expect(rory.getByRole("list", { name: "Checks" }).getByText("Passed", { exact: true })).toHaveCount(i + 2);
      await expect(record.getByLabel("What you looked at")).toHaveValue("");
    }
    const recommend = rory.locator("details", { hasText: "Recommend approval" });
    await recommend.locator("summary").click();
    await recommend.getByLabel("Why?").fill("Every check passed.");
    await recommend.getByRole("button", { name: "Recommend approval" }).click();
    await expect(rory.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
    await adele.goto(profile, { waitUntil: "networkidle" });
    const approve = adele.locator("details", { hasText: "The member is told they are approved" });
    await approve.locator("summary").click();
    await approve.getByLabel("Why?").fill("Agreed, every check passed.");
    await approve.getByRole("button", { name: "Approve" }).click();
    await expect(adele.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
  });

  await ora.goto("/app/notifications");
  await expect(ora.getByText(/approved/i).first()).toBeVisible();
  await ora.goto("/app/verification");
  await expect(ora.getByText("You are an approved member.")).toBeVisible();
  await inga.goto("/app/discover/operators?q=Ora+Newbuild");
  await inga.getByRole("list", { name: "Operators" }).getByRole("link", { name: /Ora Newbuild/ }).first().click();
  await expect(inga.getByRole("heading", { level: 1, name: /Ora Newbuild/ })).toBeVisible();
  await expect(inga.getByText("Chapel flats (fictional)").first()).toBeVisible();
  await noA11yProblems(inga);
  // Approved, and nothing to pay while billing is off.
  await ora.goto("/app/account/membership");
  await expect(ora.getByText("Nothing to pay")).toBeVisible();
});
