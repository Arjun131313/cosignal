import { expect, test, type Page } from "@playwright/test";
import { isLocal, noA11yProblems, person } from "./people";

/** An investor is checked and approved by two members of staff before discovery opens. Made-up people on the LOCAL copy. */
test.use({ actionTimeout: 8_000 });
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

let vera: Page, rosa: Page, abel: Page, hugh: Page, real: Page;
let casePath = "";

test("made-up people sign in", async ({ browser }) => {
  test.setTimeout(120_000);
  [vera, rosa, abel, hugh, real] = await Promise.all([
    person(browser, "Vera Vetted", { roles: ["investor"], sandbox: true }),
    person(browser, "Rosa Reviewer", { staff: "reviewer" }),
    person(browser, "Abel Admin", { staff: "admin" }),
    person(browser, "Hugh Helper", { staff: "support" }),
    person(browser, "Rita Realmember", { roles: ["investor"] }),
  ]);
});

test("a real member is not asked for personal details while checks are closed", async () => {
  await real.goto("/app/verification");
  await expect(real.getByText("Checks have not opened yet")).toBeVisible();
  await expect(real.getByLabel("Home address")).toHaveCount(0);
  await noA11yProblems(real);
});

test("before approval the marketplace shows nothing, and guessed addresses say the same thing", async () => {
  await vera.goto("/app/discover");
  await expect(vera.getByText("For approved members")).toBeVisible();
  for (const path of ["/operators/00000000-0000-4000-8000-000000000001", "/app/discover/00000000-0000-4000-8000-000000000001", `/app/shared/${"a".repeat(32)}`]) {
    await vera.goto(path);
    await expect(vera.getByText("For approved members")).toBeVisible();
  }
});

test("the investor fills in what is missing, leaves, comes back and applies", async () => {
  test.setTimeout(90_000);
  await vera.goto("/app/verification", { waitUntil: "networkidle" });
  await expect(vera.getByText("Not finished")).toBeVisible();
  await vera.getByLabel("Full legal name").fill("Vera Vetted");
  await vera.getByLabel("Phone number").fill("07700 900123");
  await vera.getByLabel("Country you live in").fill("United Kingdom");
  await vera.getByLabel("Home address").fill("1 Made Up Street, Leeds");
  await vera.getByRole("button", { name: "Save details" }).click();
  await expect(vera.getByText("Enter your phone number with its country code", { exact: false })).toBeVisible();
  await expect(vera.getByLabel("Home address")).toHaveValue("1 Made Up Street, Leeds");
  await vera.getByLabel("Phone number").fill("+44 7700 900123");
  await vera.getByRole("button", { name: "Save details" }).click();
  await expect(vera.getByText("Vera Vetted, +447700900123, United Kingdom.", { exact: false })).toBeVisible();
  await noA11yProblems(vera);

  await expect(vera.getByRole("link", { name: "Answer the questions about you and the risks" })).toHaveAttribute("href", "/app/questions");
  await vera.goto("/app/questions", { waitUntil: "networkidle" });
  await vera.getByLabel("Country you live in").fill("United Kingdom");
  await vera.getByLabel("Have you lent to a property operator before?").selectOption({ index: 1 });
  await vera.getByLabel("What kind of investor are you?").selectOption({ index: 1 });
  await vera.getByLabel("How much might you lend in total?").selectOption({ index: 1 });
  const questions = vera.locator("fieldset");
  for (let i = 0; i < (await questions.count()); i++) await questions.nth(i).getByRole("radio").first().check();
  await vera.getByRole("button", { name: "Save my answers" }).click();
  // The questions we got wrong say why; the other answer is then right.
  await expect(vera.getByText(/Nothing is saved yet|Saved\. You can/)).toBeVisible();
  const wrong = vera.locator("fieldset", { hasText: "Not quite." });
  for (let i = 0; i < (await wrong.count()); i++) await wrong.nth(i).getByRole("radio").nth(1).check();
  if (await wrong.count()) await vera.getByRole("button", { name: "Save my answers" }).click();
  await expect(vera.getByText("Saved. You can change your answers at any time.")).toBeVisible();

  await vera.goto("/app/verification");
  await expect(vera.getByRole("link", { name: "Say what you look for" })).toHaveAttribute("href", "/app/preferences");
  await vera.goto("/app/preferences", { waitUntil: "networkidle" });
  await vera.getByLabel("HMO", { exact: true }).check();
  await vera.getByLabel("East Midlands").check();
  await vera.getByRole("button", { name: "Save" }).click();
  await expect(vera.getByText("Nobody can find you", { exact: false }).or(vera.getByText("Saved", { exact: false })).first()).toBeVisible();

  await vera.goto("/app/verification", { waitUntil: "networkidle" });
  await expect(vera.getByText("Ready to send")).toBeVisible();
  await vera.getByRole("button", { name: "Send application" }).click();
  await expect(vera.getByText("Tick the box", { exact: false })).toBeVisible();
  await vera.getByLabel(/My details are true/).check();
  await vera.getByRole("button", { name: "Send application" }).click();
  await expect(vera.getByText(/Reference APP-/)).toBeVisible();
  await expect(vera.getByRole("button", { name: "Send application" })).toHaveCount(0);
});

test("support staff cannot open applications", async () => {
  await hugh.goto("/admin/applications");
  await expect(hugh).toHaveURL(/\/admin$/);
  await expect(hugh.locator("main").getByRole("link", { name: /Questions and complaints/ })).toBeVisible();
  await expect(hugh.getByRole("link", { name: /Applications/ })).toHaveCount(0);
  await noA11yProblems(hugh);
});

test("staff ask a question, record each check and recommend; a second person approves", async () => {
  test.setTimeout(120_000);
  await rosa.goto("/admin/applications");
  await noA11yProblems(rosa);
  casePath = (await rosa.getByRole("list", { name: "To work on" }).getByRole("link", { name: "Vera Vetted" }).first().getAttribute("href"))!;
  await rosa.goto(casePath);
  await expect(rosa.getByRole("heading", { level: 1, name: "Vera Vetted" })).toBeVisible();
  await rosa.waitForLoadState("networkidle");
  await noA11yProblems(rosa);
  await rosa.getByRole("button", { name: "Take this" }).click();
  await expect(rosa.getByText("You are working on this.")).toBeVisible();
  await expect(rosa.getByText("Every check has to be passed before anyone can recommend or approve.")).toBeVisible();

  const ask = rosa.locator("details", { hasText: "What do you need?" });
  await ask.locator("summary").click();
  await ask.getByLabel("What do you need?").fill("When could you do a ten-minute video call?");
  await ask.getByRole("button", { name: "Ask the member" }).click();
  await expect(rosa.getByRole("list", { name: "History" }).getByText("Asked the member for something")).toBeVisible();

  await vera.goto("/app/notifications");
  await expect(vera.getByRole("link", { name: /We need something from you/ })).toHaveAttribute("href", "/app/verification");
  await vera.goto("/app/verification", { waitUntil: "networkidle" });
  await expect(vera.getByText("When could you do a ten-minute video call?").first()).toBeVisible();
  await vera.waitForLoadState("networkidle");
  await vera.getByLabel("Your answer").fill("Tuesday at 10am, please.");
  await vera.getByRole("button", { name: "Send answer" }).click();
  await expect(vera.getByText("Answer received")).toBeVisible();

  await rosa.reload({ waitUntil: "networkidle" });
  const record = rosa.getByRole("form", { name: "Record a check" });
  for (const [i, kind] of ["Phone number", "Identity", "Where you live", "Proof of funds", "Whether we can accept you"].entries()) {
    await record.getByLabel("Check", { exact: true }).selectOption({ label: kind });
    await record.getByLabel("How", { exact: true }).selectOption("test");
    await record.getByLabel("Result", { exact: true }).selectOption("passed");
    await record.getByLabel("What you looked at").fill(`Made-up evidence for ${kind.toLowerCase()}.`);
    await record.getByRole("button", { name: "Record check" }).click();
    await expect(rosa.getByRole("list", { name: "Checks" }).getByText("Passed", { exact: true })).toHaveCount(i + 3);
    await expect(record.getByLabel("What you looked at")).toHaveValue("");
  }
  const recommend = rosa.locator("details", { hasText: "Recommend approval" });
  await recommend.locator("summary").click();
  await recommend.getByLabel("Why?").fill("Every check passed.");
  await recommend.getByRole("button", { name: "Recommend approval" }).click();
  await expect(rosa.getByText("You recommended this, so a different member of staff has to approve it.")).toBeVisible();
  await expect(rosa.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);

  // Not approved yet, so still nothing.
  await vera.goto("/app/discover");
  await expect(vera.getByText("For approved members")).toBeVisible();

  await abel.goto(casePath, { waitUntil: "networkidle" });
  const approve = abel.locator("details", { hasText: "The member is told they are approved" });
  await approve.locator("summary").click();
  await approve.getByLabel("Why?").fill("Agreed, every check passed.");
  await approve.getByRole("button", { name: "Approve" }).click();
  await expect(abel.getByText("Approved").first()).toBeVisible();
});

test("approval opens discovery; changing a checked detail closes it again", async () => {
  await vera.goto("/app/verification", { waitUntil: "networkidle" });
  await expect(vera.getByText("You are an approved member.")).toBeVisible();
  await expect(vera.getByText("Agreed, every check passed.")).toHaveCount(0);
  await noA11yProblems(vera);
  await vera.goto("/app/discover");
  await expect(vera.getByText("Every figure is the operator's own", { exact: false })).toBeVisible();

  await vera.goto("/app/verification", { waitUntil: "networkidle" });
  await vera.getByText("Change your details").click();
  await vera.getByLabel("Full legal name").fill("Vera Newname");
  await vera.getByRole("button", { name: "Save details" }).click();
  await expect(vera.getByText("A check needs doing again")).toBeVisible();
  await vera.goto("/app/discover");
  await expect(vera.getByText("For approved members")).toBeVisible();
});
