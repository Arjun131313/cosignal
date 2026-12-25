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
  await ian.goto(introUrl);
  await ian.getByRole("link", { name: "Start a loan record" }).click();
  await expect(ian.getByLabel("Name for this loan")).toHaveValue(TITLE);
  await expect(ian.getByLabel("Investor (I lent the money)")).toBeChecked();
  // Someone else's introduction gives nothing away.
  await rob.goto(`/app/deals/new?introduction=${introUrl.split("/").pop()}`);
  await expect(rob.getByLabel("Name for this loan")).toHaveValue("");
  await ian.goto(introUrl);
});

test("the document room opens for the investor, is logged for the operator, and is closed to others", async () => {
  const href = (await ian.getByRole("link", { name: "valuation.pdf" }).getAttribute("href"))!;
  expect(await fetchFile(ian, href)).toMatchObject({ status: 303, body: "%PDF-" });
  expect((await fetchFile(rob, href)).status).toBe(404);
  await olga.goto(introUrl);
  await expect(olga.getByText(/Last opened by the investor/)).toBeVisible();
  // The store itself refuses anyone without a link.
  const direct = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/listing-files/x.pdf`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! } });
  expect(direct.ok).toBe(false);
});

test("the investor keeps a private checklist", async () => {
  await ian.goto(introUrl, { waitUntil: "networkidle" });
  await ian.getByLabel(/Visit the property/).check();
  await ian.getByRole("button", { name: "Save checklist" }).click();
  await expect(ian.getByText("Saved. Only you can see this list.")).toBeVisible();
  await ian.reload();
  await expect(ian.getByLabel(/Visit the property/)).toBeChecked();
  await expect(olga.getByText("Your own checklist")).toHaveCount(0);
});

test("a reported message reaches staff word for word, and they can remove it", async () => {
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
  await ian.goto(introUrl, { waitUntil: "networkidle" });
  const href = (await ian.getByRole("link", { name: "valuation.pdf" }).getAttribute("href"))!;
  await ian.getByRole("button", { name: "End this introduction" }).click();
  await expect(ian.getByText("Ended", { exact: true })).toBeVisible();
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
