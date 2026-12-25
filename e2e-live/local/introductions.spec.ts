import { expect, test, type Page } from "@playwright/test";
import { draftListing, sendAndPublish } from "./listing";
import { isLocal, noA11yProblems, person, reportCard } from "./people";

/** Introductions, private messages and the document room, with made-up people on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

const TITLE = "Mill flats (introductions test)";
const PDF = Buffer.from("%PDF-1.4\n% fictional valuation\n%%EOF\n");
let olga: Page, ian: Page, sue: Page, rob: Page;
let introUrl = "";

/** Downloads as this person and returns the answer, following the one-minute link. */
async function fetchFile(page: Page, href: string) {
  const res = await page.request.get(href, { maxRedirects: 0 });
  const to = res.headers()["location"];
  return { status: res.status(), to, body: to?.includes("/storage/") ? (await (await fetch(to)).text()).slice(0, 5) : "" };
}

/** Another #part of the same address does not load the page again, so ask for it. */
async function openPart(page: Page, part: string) {
  await page.goto(`${introUrl}#${part}`);
  await page.reload({ waitUntil: "networkidle" });
}

test("made-up people sign in", async ({ browser }) => {
  test.setTimeout(120_000);
  [olga, ian, sue, rob] = await Promise.all([
    person(browser, "Olga Operator", { roles: ["operator"], sandbox: true }),
    person(browser, "Ian Investor", { roles: ["investor"], sandbox: true }),
    person(browser, "Sue Staff", { staff: "admin" }),
    person(browser, "Rob Realmember", { roles: ["investor"] }),
  ]);
});

test("the operator adds a PDF; anything that is not a PDF is refused and deleted", async () => {
  await draftListing(olga, TITLE, "ZZ000002");
  await olga.waitForLoadState("networkidle");
  const add = olga.getByRole("form", { name: "Add a file" });
  await add.getByLabel("PDF, up to 10 MB").setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("x") });
  await add.getByRole("button", { name: "Add file" }).click();
  await expect(add.getByText("Choose a PDF with a name")).toBeVisible();
  await add.getByLabel("PDF, up to 10 MB").setInputFiles({ name: "pretend.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ not a pdf") });
  await add.getByRole("button", { name: "Add file" }).click();
  await expect(add.getByText("That is not a PDF, so it was deleted.")).toBeVisible();
  await add.getByLabel("PDF, up to 10 MB").setInputFiles({ name: "valuation.pdf", mimeType: "application/pdf", buffer: PDF });
  await add.getByRole("button", { name: "Add file" }).click();
  await expect(olga.getByRole("link", { name: "valuation.pdf" })).toBeVisible();
  await expect(olga.getByText("pretend.pdf")).toHaveCount(0);
  await noA11yProblems(olga);
  await sendAndPublish(olga, sue, TITLE, async (card) => {
    const href = (await card.getByRole("link", { name: "valuation.pdf" }).getAttribute("href"))!;
    expect(await fetchFile(sue, href)).toMatchObject({ status: 303, body: "%PDF-" });
  });
});

test("the investor asks without showing a name; only the operator can accept", async () => {
  await ian.goto("/app/discover");
  await ian.getByRole("link", { name: TITLE, exact: true }).click();
  await ian.waitForLoadState("networkidle");
  await ian.getByLabel("Your note to the operator").fill("Hi");
  await ian.getByRole("button", { name: "Ask for an introduction" }).click();
  await expect(ian.getByText("Write a note of 10 to 1,000 characters")).toBeVisible();
  await expect(ian.getByLabel("Your note to the operator")).toHaveValue("Hi");
  await ian.getByLabel("Your note to the operator").fill("I would like to read the valuation before deciding anything.");
  await expect(ian.getByRole("status", { name: "What the operator will see" })).toContainText("Not your name");
  await ian.getByRole("button", { name: "Ask for an introduction" }).click();
  await expect(ian).toHaveURL(/\/app\/introductions\/[0-9a-f-]{36}$/);
  introUrl = new URL(ian.url()).pathname;
  await expect(ian.getByRole("button", { name: "Accept" })).toHaveCount(0);
  await expect(ian.getByRole("button", { name: "Withdraw" })).toBeVisible();

  await olga.goto("/app/notifications");
  await expect(olga.getByText(TITLE)).toBeVisible();
  await olga.getByRole("link", { name: /asked for an introduction/ }).click();
  await expect(olga.getByRole("heading", { level: 1, name: /^Investor INV-/ })).toBeVisible();
  await expect(olga.getByText("Ian Investor")).toHaveCount(0);
  await olga.waitForLoadState("networkidle");
  // A question first. The answer comes back by reference, and only then does the operator decide.
  await olga.getByText("Ask something before you answer").click();
  await olga.getByLabel("Your question").fill("Have you lent on an HMO before?");
  await olga.getByRole("button", { name: "Send question" }).click();
  await expect(olga.getByText("More information wanted")).toBeVisible();
  await ian.goto("/app", { waitUntil: "networkidle" });
  await ian.getByRole("link", { name: /^Answer/ }).click();
  await ian.waitForLoadState("networkidle");
  await noA11yProblems(ian);
  await ian.getByLabel("Your reply").fill("Yes, twice.");
  await ian.getByRole("button", { name: "Send reply" }).click();
  await expect(ian.getByRole("list", { name: "Conversation" }).getByText("Yes, twice.")).toBeVisible();
  await olga.goto(introUrl, { waitUntil: "networkidle" });
  await expect(olga.getByRole("list", { name: "Conversation" }).getByText("Yes, twice.")).toBeVisible();
  await expect(olga.getByText("Ian Investor")).toHaveCount(0);
  await olga.getByRole("button", { name: "Accept" }).click();
  await expect(olga.getByRole("heading", { level: 1, name: "Ian Investor" })).toBeVisible();
});

test("messages reach the other side, and nobody else", async () => {
  await olga.getByLabel("Message", { exact: true }).fill("Thank you. The valuation is in the document room.");
  await olga.getByRole("button", { name: "Send", exact: true }).click();
  await expect(olga.getByRole("list", { name: "Conversation" }).getByText("The valuation is in")).toBeVisible();
  await expect(olga.getByLabel("Message", { exact: true })).toHaveValue("");
  await ian.goto(introUrl);
  await expect(ian.getByText("Thank you. The valuation is in the document room.")).toBeVisible();
  await noA11yProblems(ian);
  for (const p of [rob, sue]) {
    await p.goto(introUrl);
    await expect(p.getByText("The valuation is in the document room.")).toHaveCount(0);
  }
});

test("a loan record started from an introduction keeps the project's name and the right side", async () => {
  await openPart(ian, "progress");
  await ian.getByRole("link", { name: "Start a loan record" }).click();
  await expect(ian.getByLabel("Name for this loan")).toHaveValue(TITLE);
  await expect(ian.getByLabel("Investor (I lent the money)")).toBeChecked();
  // Someone else's introduction gives nothing away.
  await rob.goto(`/app/deals/new?introduction=${introUrl.split("/").pop()}`);
  await expect(rob.getByLabel("Name for this loan")).toHaveValue("");
});

test("the document room opens for the investor, is logged for the operator, and is closed to others", async () => {
  await openPart(ian, "papers");
  const href = (await ian.getByRole("link", { name: "valuation.pdf", exact: true }).getAttribute("href"))!;
  expect(await fetchFile(ian, href)).toMatchObject({ status: 303, body: "%PDF-" });
  expect(await fetchFile(ian, `${href}?read=1`)).toMatchObject({ status: 303, body: "%PDF-" });
  expect((await fetchFile(rob, href)).status).toBe(404);
  await openPart(olga, "papers");
  await expect(olga.getByText(/Last opened by the investor .* 2 times in all/)).toBeVisible();
  // The store itself refuses anyone without a link.
  const direct = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/listing-files/x.pdf`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! } });
  expect(direct.ok).toBe(false);
});

test("opening a paper is not reviewing it, and what the investor marks is private", async () => {
  await openPart(ian, "papers");
  const paper = ian.getByRole("list", { name: "Files" }).getByRole("listitem");
  await expect(paper.getByText("Opened", { exact: true })).toBeVisible();
  await expect(ian.getByText(/title, planning, costs, insurance/)).toBeVisible();
  await paper.getByText("Mark it or ask about it").click();
  await paper.getByRole("combobox", { name: "How far I got" }).selectOption("contents_reviewed");
  await paper.getByLabel("My note").fill("Looks high to me");
  await paper.getByRole("button", { name: "Save" }).click();
  await expect(paper.getByText("You went through it", { exact: true })).toBeVisible();
  await paper.getByLabel("Ask the operator about it").fill("Who paid for this valuation?");
  await paper.getByRole("button", { name: "Send question" }).click();
  await expect(paper.getByText("Question waiting")).toBeVisible();
  await noA11yProblems(ian);

  await olga.goto(introUrl, { waitUntil: "networkidle" });
  await expect(olga.getByText("Looks high to me")).toHaveCount(0);
  const asked = olga.getByRole("list", { name: "Conversation" }).getByRole("listitem").filter({ hasText: "Who paid for this valuation?" });
  await asked.getByText("Answer this").click();
  await asked.getByLabel("Your reply").fill("We did, in June.");
  await asked.getByRole("button", { name: "Send reply" }).click();
  await expect(asked.getByText("Answered", { exact: true })).toBeVisible();
  await openPart(olga, "papers");
  await olga.getByRole("button", { name: /Close it to this investor/ }).click();
  await expect(olga.getByText("Closed to this investor")).toBeVisible();
  await openPart(ian, "papers");
  await expect(ian.getByText("Ask the operator to open it").first()).toBeVisible();
  await olga.getByRole("button", { name: /Let this investor open it/ }).click();
  await expect(olga.getByRole("button", { name: /Close it to this investor/ })).toBeVisible();
});

test("they arrange a viewing, and agree the stage it has reached", async () => {
  await openPart(ian, "meetings");
  const when = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  await ian.getByRole("combobox", { name: "What", exact: true }).selectOption("viewing");
  await ian.getByLabel("When (UK time)").fill(`${when}T14:00`);
  await ian.getByLabel("Where, or who calls whom").fill("At the property");
  await ian.getByRole("button", { name: "Suggest this time" }).click();
  await expect(ian.getByText("Waiting for them")).toBeVisible();
  await noA11yProblems(ian);
  await openPart(olga, "meetings");
  await expect(olga.getByText(/at 14:00 UK time/)).toBeVisible();
  await olga.getByRole("button", { name: "Agree to this time" }).click();
  await expect(olga.getByText("Agreed by both", { exact: true })).toBeVisible();
  const [file] = await Promise.all([olga.waitForEvent("download"), olga.getByRole("link", { name: "Add to your calendar" }).click()]);
  expect(file.suggestedFilename()).toMatch(/\.ics$/);

  await openPart(ian, "progress");
  await ian.getByRole("button", { name: "Due diligence" }).click();
  await expect(ian.getByText("You moved it to due diligence")).toBeVisible();
  await ian.getByRole("button", { name: "We have agreed terms" }).click();
  await expect(ian.getByText("You say terms agreed")).toBeVisible();
  await noA11yProblems(ian);
  await openPart(olga, "progress");
  await expect(olga.getByText("They say terms agreed")).toBeVisible();
  await olga.getByRole("button", { name: "We have agreed terms" }).click();
  await expect(olga.getByText("Both say terms agreed")).toBeVisible();
});

test("the investor keeps a private checklist: done, not done, and more evidence wanted are different answers", async () => {
  await openPart(ian, "progress");
  await ian.getByLabel(/Visit the property/).selectOption("done");
  await ian.getByLabel(/independent legal advice/).selectOption("more_wanted");
  await ian.getByRole("button", { name: "Save checklist" }).click();
  await expect(ian.getByText("Saved. Only you can see this list.")).toBeVisible();
  await ian.reload();
  await expect(ian.getByLabel(/Visit the property/)).toHaveValue("done");
  await expect(ian.getByLabel(/independent legal advice/)).toHaveValue("more_wanted");
  await expect(olga.getByText("Your own checklist")).toHaveCount(0);
});

test("the operator keeps private notes about the investor, who never sees them", async () => {
  await olga.goto("/app/contacts", { waitUntil: "networkidle" });
  await noA11yProblems(olga);
  await olga.getByRole("list", { name: "Your investors" }).getByRole("link", { name: "Ian Investor" }).click();
  await expect(olga.getByRole("heading", { level: 1, name: "Ian Investor" })).toBeVisible();
  await olga.waitForLoadState("networkidle");
  await olga.getByRole("combobox", { name: "Stage" }).selectOption("diligence");
  await olga.getByLabel("Follow up on").fill(new Date().toISOString().slice(0, 10));
  await olga.getByLabel("Labels").fill("HMO, Derby");
  await olga.getByRole("button", { name: "Save", exact: true }).click();
  await expect(olga.getByText("Saved. Only you can see this.")).toBeVisible();
  await olga.getByLabel("What it is").selectOption("task");
  await olga.getByLabel("Your words").fill("Send the building quotes");
  await olga.getByRole("button", { name: "Add", exact: true }).click();
  await expect(olga.getByRole("list", { name: "Tasks" }).getByText("Send the building quotes")).toBeVisible();
  await noA11yProblems(olga);
  await olga.goto("/app/contacts?label=Derby");
  await expect(olga.getByText("1 task to do")).toBeVisible();
  await olga.goto("/app");
  await expect(olga.getByText("You asked to be reminded about this investor.")).toBeVisible();
  await ian.goto(new URL(olga.url()).origin + "/app/contacts");
  await expect(ian.getByText("This page is for operators.")).toBeVisible();
});

test("search finds words in messages, and a pinned conversation stays on top", async () => {
  await ian.goto(introUrl, { waitUntil: "networkidle" });
  await ian.getByRole("button", { name: "Pin to the top" }).click();
  await expect(ian.getByRole("button", { name: "Unpin" })).toBeVisible();
  await ian.goto("/app/introductions", { waitUntil: "networkidle" });
  await expect(ian.getByText(/^Pinned\./)).toBeVisible();
  await noA11yProblems(ian);
  await ian.getByLabel("Search your messages").fill("in june");
  await ian.getByRole("button", { name: "Search", exact: true }).click();
  await expect(ian.getByRole("list", { name: "Messages found" }).getByText("We did, in June.")).toBeVisible();
});

test("a reported message reaches staff word for word, and they can remove it", async () => {
  await openPart(ian, "messages");
  const theirs = ian.getByRole("list", { name: "Conversation" }).getByRole("listitem").filter({ hasText: "Thank you." });
  await theirs.getByText("Report this message").click();
  await theirs.getByLabel("What is wrong?").fill("Testing the report route (fictional).");
  await theirs.getByRole("button", { name: "Send report" }).click();
  await expect(ian.getByText("Our staff will look at it.")).toBeVisible();
  await sue.goto("/admin/reports");
  const card = reportCard(sue, "Testing the report route (fictional).");
  await expect(sue.getByText("Thank you. The valuation is in the document room.")).toBeVisible();
  await expect(sue.getByText("I would like to read the valuation")).toHaveCount(0);
  await card.getByLabel(/Your reason/).fill("Removed for the test.");
  await card.getByRole("button", { name: "Remove it" }).click();
  await expect(sue.getByText("Saved.")).toBeVisible();
  await olga.goto(introUrl);
  await expect(olga.getByText("Removed by our staff after a report.")).toBeVisible();
});

test("ending it closes the room; the investor can choose to be found, by reference only", async () => {
  await openPart(ian, "papers");
  const href = (await ian.getByRole("link", { name: "valuation.pdf", exact: true }).getAttribute("href"))!;
  await openPart(ian, "progress");
  await ian.getByRole("button", { name: "End this introduction" }).click();
  await expect(ian.getByText("Closed after agreeing", { exact: true })).toBeVisible();
  expect((await fetchFile(ian, href)).status).toBe(404);

  await ian.goto("/app/preferences", { waitUntil: "networkidle" });
  await ian.getByLabel(/Let operators find me/).check();
  await ian.getByLabel("HMO", { exact: true }).check();
  await ian.getByLabel("East Midlands").check();
  await ian.getByRole("button", { name: "Save" }).click();
  await expect(ian.getByText("Operators can find you by reference, without your name.")).toBeVisible();
  await noA11yProblems(ian);

  await olga.goto("/app/investors", { waitUntil: "networkidle" });
  const row = olga.getByRole("listitem").filter({ hasText: "East Midlands" }).first();
  await expect(olga.getByText("Ian Investor")).toHaveCount(0);
  await noA11yProblems(olga);
  await row.getByText("Ask for an introduction").click();
  await row.getByLabel("Your note").fill("Would you like to talk about this project?");
  await row.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(olga).toHaveURL(/\/app\/introductions\/[0-9a-f-]{36}$/);
  await expect(olga.getByRole("button", { name: "Accept" })).toHaveCount(0);
  await olga.waitForLoadState("networkidle");
  await ian.goto(new URL(olga.url()).pathname, { waitUntil: "networkidle" });
  await ian.getByRole("button", { name: "Decline" }).click();
  await expect(ian.getByText("Declined", { exact: true })).toBeVisible();
});

test("a real member is told introductions are switched off", async () => {
  await rob.goto("/app/introductions");
  await expect(rob.getByText("Introductions between real members are switched off")).toBeVisible();
  await noA11yProblems(rob);
});

test("blocking hides both sides from each other, and can be undone", async () => {
  await ian.goto(introUrl, { waitUntil: "networkidle" });
  await ian.getByText("Block this person").click();
  await ian.getByLabel("Yes, block them").check();
  await ian.getByRole("button", { name: "Block", exact: true }).click();
  await expect(ian.getByText("Blocked. You can unblock them")).toBeVisible();
  await ian.goto("/app/discover");
  await expect(ian.getByRole("link", { name: TITLE, exact: true })).toHaveCount(0);
  await olga.goto("/app/investors");
  await expect(olga.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(olga.getByRole("list", { name: "Investors", exact: true })).toHaveCount(0);
  await ian.goto("/app/introductions", { waitUntil: "networkidle" });
  await ian.getByText("People you blocked").click();
  await ian.getByRole("button", { name: "Unblock Olga Operator" }).click();
  await expect(ian.getByText("People you blocked")).toHaveCount(0);
});
