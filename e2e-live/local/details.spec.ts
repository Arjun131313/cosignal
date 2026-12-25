import { expect, test, type Page } from "@playwright/test";
import { approveTestLogins, isLocal, noA11yProblems, person, reportCard } from "./people";

/** Past projects and the contact form, on the LOCAL copy (see beta.spec.ts). Everything is made up. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

let owner: Page, investor: Page, outsider: Page, staff: Page;
let profile = "";
const added = () => investor.getByRole("list", { name: "Past projects", exact: true }).getByRole("listitem").first();

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  [owner, investor, outsider, staff] = await Promise.all([
    person(browser, "Sol Trader", { roles: ["operator"], sandbox: true }),
    person(browser, "Ina Lender", { roles: ["investor"], sandbox: true }),
    person(browser, "Otto Outside", { roles: ["investor"] }),
    person(browser, "Stella Staff", { staff: "admin" }),
  ]);
});

test("an operator adds a project that went badly, with a photo", async () => {
  await owner.goto("/app/projects");
  await expect(owner.getByRole("heading", { level: 1, name: "Past projects" })).toBeVisible();
  await noA11yProblems(owner);
  await owner.getByRole("link", { name: "Add a past project" }).click();
  await owner.getByLabel("Name", { exact: true }).fill("Mill conversion (fictional)");
  await owner.getByLabel("Strategy").selectOption({ index: 1 });
  await owner.getByLabel("Property type").selectOption({ index: 1 });
  await owner.getByLabel("Town").fill("Leeds");
  await owner.getByLabel("Region").selectOption({ index: 1 });
  await owner.getByLabel("Month started").fill("2022-01");
  await owner.getByLabel("Month finished").fill("2023-06");
  await owner.getByLabel("Bought for (£)").fill("180,000");
  await owner.getByLabel("Works (£)").fill("95,000");
  await owner.getByLabel("Other costs (£)").fill("20,000");
  await owner.getByLabel("At the end it was").selectOption("sold");
  await owner.getByLabel(/Sale price/).fill("270,000");
  await owner.getByLabel("Lost money").check();
  await owner.getByRole("button", { name: "Add to my profile" }).click();
  await expect(owner.getByText("Say what happened, in at least 20 characters.")).toBeVisible();
  await expect(owner.getByText("Tick the box to add this to your profile.")).toBeVisible();
  await expect(owner.getByLabel("Lost money")).toBeChecked(); // what was typed is kept
  await expect(owner.getByLabel("Bought for (£)")).toHaveValue("180,000");
  await noA11yProblems(owner);
  await owner.getByLabel(/^What happened/).fill("Dry rot doubled the cost of the works, so it sold for less than it cost.");
  await owner.getByRole("button", { name: "Save draft" }).click();
  await expect(owner.getByText(/^Draft saved/)).toBeVisible();

  const photos = owner.getByRole("form", { name: "Add a photo" });
  await photos.getByLabel("Photo").setInputFiles({ name: "not-a-photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from("%PDF-1.7 hello") });
  await photos.getByLabel("What it shows").fill("The front");
  await photos.getByRole("button", { name: "Add photo" }).click();
  await expect(photos.getByText("We could not read that photo.")).toBeVisible();
  await photos.getByLabel("Photo").setInputFiles({ name: "front.png", mimeType: "image/png", buffer: await owner.screenshot() });
  await photos.getByRole("button", { name: "Add photo" }).click();
  const shown = owner.getByRole("img", { name: "The front" });
  await expect(shown).toBeVisible();
  await expect.poll(() => shown.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(100);
  await noA11yProblems(owner);

  await owner.getByLabel(/^This is accurate/).check();
  await owner.getByRole("button", { name: "Add to my profile" }).click();
  await expect(owner.getByText("Saved. This is on your profile.")).toBeVisible();
  await expect(owner.getByRole("button", { name: "Delete this draft" })).toHaveCount(0);
  await noA11yProblems(owner);
});

test("a correction is kept on record, and a problem cannot be taken off", async () => {
  // Adding another starts from an empty form, not the last project's answers.
  await owner.goto("/app/projects");
  await expect(owner.getByRole("heading", { level: 1, name: "Past projects" })).toBeVisible();
  await owner.getByRole("link", { name: "Add a past project" }).click();
  await expect(owner.getByLabel("Name", { exact: true })).toHaveValue("");
  await owner.goto("/app/projects");
  await expect(owner.getByRole("heading", { level: 1, name: "Past projects" })).toBeVisible();
  await owner.getByRole("link", { name: "Mill conversion (fictional)" }).click();
  await owner.getByText("Correct something").click();
  await expect(owner.getByRole("checkbox", { name: "Lost money" })).toBeDisabled();
  await owner.getByLabel("Works (£)").fill("110,000");
  await owner.getByRole("button", { name: "Save correction" }).click();
  await expect(owner.getByText("You changed it. We kept the earlier figures")).toBeVisible();
  await expect(owner.getByText("£110,000").first()).toBeVisible();
});

test("only investors with listings open see it, with the photo, as self-reported", async () => {
  approveTestLogins();
  await owner.goto("/app/company");
  await owner.getByLabel(/^Sole trader/).check();
  await owner.getByLabel("Trading name").fill("Sol Builds (fictional)");
  await owner.getByLabel("Business address").fill("1 Made Up Street, Leeds, ZZ1 1ZZ");
  await owner.getByLabel("Trading since (year)").fill("2016");
  await owner.getByRole("button", { name: "Save business details" }).click();
  await expect(owner.getByTestId("scoped-badge")).toBeVisible();
  await owner.goto("/app/projects");
  await expect(owner.getByRole("heading", { level: 1, name: "Past projects" })).toBeVisible();
  profile = (await owner.getByRole("link", { name: "See my profile" }).getAttribute("href"))!;

  await investor.goto(profile);
  await expect(investor.getByText("Sole trader: Sol Builds (fictional)")).toBeVisible();
  await expect(investor.getByText(/no Companies House record to check/)).toBeVisible();
  await expect(investor.locator("body")).not.toContainText("Made Up Street");
  await expect(added()).toContainText("Self-reported");
  await expect(added()).toContainText("Lost money");
  const src = (await added().getByRole("img", { name: "The front" }).getAttribute("src"))!;
  await noA11yProblems(investor);
  expect((await investor.request.get(src)).headers()["content-type"]).toBe("image/jpeg");

  await outsider.goto(profile);
  await expect(outsider.locator("body")).not.toContainText("Mill conversion");
  expect((await outsider.request.get(src)).status()).toBe(404);
});

test("staff can take the wording off after a report, but the facts stay", async () => {
  await added().getByText(/^Report/).first().click();
  await added().getByRole("textbox").fill("Names a neighbour (fictional).");
  await added().getByRole("button", { name: /report/i }).last().click();
  await expect(investor).toHaveURL(/reported=/);
  await staff.goto("/admin/reports");
  const card = reportCard(staff, "Names a neighbour (fictional).");
  await expect(card).toContainText("Past project");
  const photo = (await card.getByRole("link", { name: "The front" }).getAttribute("href"))!;
  expect((await staff.request.get(photo)).headers()["content-type"]).toBe("image/jpeg");
  await card.getByLabel(/Your reason/).fill("It named a private person.");
  await card.getByRole("button", { name: "Remove it" }).click();
  await expect(staff.getByText(/^Saved\./)).toBeVisible();
  await investor.goto(profile);
  await expect(added()).toContainText("Staff removed the wording and photos");
  await expect(added()).toContainText("Lost money");
  await expect(added()).toContainText("£110,000");
  await expect(added().getByRole("img")).toHaveCount(0);
  await expect(added()).not.toContainText("Dry rot");
  // The facts can still be corrected, but the words and photos cannot come back.
  await owner.goto("/app/projects");
  await expect(owner.getByRole("heading", { level: 1, name: "Past projects" })).toBeVisible();
  await owner.getByRole("link", { name: "Past project", exact: true }).click();
  await expect(owner.getByRole("form", { name: "Add a photo" })).toHaveCount(0);
  await owner.getByText("Correct something").click();
  await expect(owner.getByLabel(/^What happened/)).toHaveCount(0);
  await owner.getByLabel("Works (£)").fill("111,000");
  await owner.getByRole("button", { name: "Save correction" }).click();
  await expect(owner.getByText("£111,000").first()).toBeVisible();
});

test("a member writes to us and staff answer; a visitor is asked to sign in", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByRole("heading", { name: "Members can write to us now" })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);

  await outsider.goto("/contact");
  await noA11yProblems(outsider, "[data-testid=demo-banner]"); // on every public page, and outside its landmarks
  await outsider.getByRole("button", { name: "Send message" }).click();
  await expect(outsider.getByText("Choose what it is about.")).toBeVisible();
  await outsider.getByLabel("What is it about?").selectOption("Signing in or my account");
  await outsider.getByLabel("Message").fill("I have a new phone (fictional).");
  await outsider.getByRole("button", { name: "Send message" }).click();
  await expect(outsider.getByText(/^Sent\./)).toBeVisible();

  await staff.goto("/admin");
  await expect(staff.getByRole("link", { name: /Contact form messages \(\d+ to answer\)/ })).toBeVisible();
  await staff.goto("/admin/messages");
  await noA11yProblems(staff);
  const card = staff.getByText("I have a new phone (fictional).").locator("xpath=..");
  await expect(card).toContainText("otto.outside");
  await expect(card.getByRole("link", { name: "Reply by email" })).toHaveAttribute("href", /^mailto:otto\.outside/);
  await card.getByLabel(/What you did/).fill("Replied by email.");
  await card.getByRole("button", { name: "Mark as answered" }).click();
  await expect(staff.getByText("Marked as answered.")).toBeVisible();
});
