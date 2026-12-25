import { expect, test, type Page } from "@playwright/test";
import { draftListing, sendAndPublish } from "./listing";
import { approveTestLogins, isLocal, noA11yProblems, person } from "./people";

/** Pictures, a profile address and the map, with made-up people on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

let polly: Page, ivan: Page, uma: Page, staff: Page;
const TITLE = "Showcase terrace SC";
const address = `polly-${Date.now().toString(36)}`;
let profile = "";

async function addPicture(page: Page, name: string, caption: string) {
  const form = page.getByRole("form", { name: `Add a ${name}` });
  await form.getByLabel("Photo", { exact: true }).setInputFiles({ name: "p.png", mimeType: "image/png", buffer: await page.screenshot() });
  await form.getByLabel("What it shows").fill(caption);
  await form.getByRole("button", { name: `Add ${name}` }).click();
}

test("an operator fills in their profile", async ({ browser }) => {
  test.setTimeout(180_000);
  [polly, ivan, uma, staff] = await Promise.all([
    person(browser, "Polly Portrait", { roles: ["operator"], sandbox: true }),
    person(browser, "Ivan Looking", { roles: ["investor"], sandbox: true }),
    person(browser, "Vera Vetted", { roles: ["investor"], sandbox: true }), // left unapproved by approveTestLogins()
    person(browser, "Sid Showcase", { staff: "admin" }),
  ]);
  await polly.goto("/app/profile", { waitUntil: "networkidle" });
  for (const [name, caption] of [["portrait", "Polly at a site visit"], ["logo", "Polly Homes logo"], ["cover photo", "Finished terrace"]]) {
    await addPicture(polly, name, caption);
    await expect(polly.getByRole("list", { name: `Your ${name}` }).getByRole("img")).toBeVisible();
  }
  await expect(polly.getByRole("form", { name: "Add a portrait" })).toHaveCount(0);
  const form = polly.getByRole("form", { name: "Your profile address" });
  await form.getByLabel("Address").fill(address);
  await form.getByRole("button", { name: "Save address" }).click();
  await expect(form.getByText("You can choose an address once you are approved.")).toBeVisible();
  approveTestLogins("Polly Portrait");
  await form.getByLabel("Address").fill("Not OK!");
  await form.getByRole("button", { name: "Save address" }).click();
  await expect(form.getByText("Use 3 to 40 small letters")).toBeVisible();
  await form.getByLabel("Address").fill(address);
  await form.getByRole("button", { name: "Save address" }).click();
  await expect(polly.getByRole("link", { name: new RegExp(`/operators/${address}$`) })).toBeVisible();
  await noA11yProblems(polly);
});

test("a long form asks before what was typed is lost", async () => {
  await polly.goto("/app/profile", { waitUntil: "networkidle" });
  await polly.getByRole("form", { name: "Edit profile" }).getByLabel(/town|location/i).first().fill("Leeds");
  polly.once("dialog", (d) => d.dismiss());
  await polly.getByRole("link", { name: "Loans", exact: true }).first().click();
  await expect(polly).toHaveURL(/\/app\/profile$/);
  polly.once("dialog", (d) => d.accept());
  await polly.getByRole("link", { name: "Loans", exact: true }).first().click();
  await expect(polly).toHaveURL(/\/app\/deals$/);
});

test("listing photos go through staff, then cannot be swapped", async () => {
  test.setTimeout(120_000);
  const id = await draftListing(polly, TITLE, "ZZ000003");
  await polly.waitForLoadState("networkidle");
  await addPicture(polly, "photo", "The front before works");
  await expect(polly.getByRole("list", { name: "Photos" }).getByRole("img")).toBeVisible();
  await sendAndPublish(polly, staff, TITLE, async (card) => {
    const link = card.getByRole("link", { name: "The front before works" });
    const res = await staff.request.get((await link.getAttribute("href"))!);
    expect(res.headers()["content-type"]).toBe("image/jpeg");
  });
  await polly.goto(`/app/listings/${id}`, { waitUntil: "networkidle" });
  await expect(polly.getByRole("form", { name: "Add a photo" })).toHaveCount(0);
});

test("an approved investor sees it all, by address and on the map", async () => {
  await ivan.goto("/app/discover?q=Showcase", { waitUntil: "networkidle" });
  await ivan.getByText("Choose areas on a map").click();
  await ivan.getByRole("list", { name: "Projects by area" }).getByRole("link", { name: /East Midlands/ }).click();
  await expect(ivan).toHaveURL(/regions=East/);
  await expect(ivan.getByRole("status")).toHaveText("1 project");
  await noA11yProblems(ivan);
  await ivan.getByRole("link", { name: TITLE, exact: true }).click();
  await expect(ivan.getByRole("img", { name: "Photo: The front before works" })).toBeVisible();
  await expect(ivan.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Projects" })).toBeVisible();
  await noA11yProblems(ivan);
  await ivan.goto(`/operators/${address}`, { waitUntil: "networkidle" });
  await expect(ivan.getByRole("heading", { name: "Polly Portrait" })).toBeVisible();
  const portrait = ivan.getByRole("img", { name: "Portrait: Polly at a site visit" });
  await expect(portrait).toBeVisible();
  profile = (await portrait.getAttribute("src"))!;
  expect(await portrait.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await noA11yProblems(ivan);
  await ivan.setViewportSize({ width: 320, height: 700 });
  expect(await ivan.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("someone not approved gets the same answer as for an address nobody has", async ({ request }) => {
  const words = async (path: string) => {
    await uma.goto(path, { waitUntil: "networkidle" });
    return uma.locator("main").innerText();
  };
  expect(await words(`/operators/${address}`)).toBe(await words("/operators/nobody-has-this"));
  expect(await uma.content()).not.toContain("Polly");
  expect((await uma.request.get(profile)).status()).toBe(404);
  expect((await request.get(profile, { maxRedirects: 0 })).headers()["content-type"] ?? "").not.toContain("image");
});

test("a report takes the pictures off", async () => {
  await ivan.setViewportSize({ width: 1280, height: 800 });
  await ivan.goto(`/operators/${address}`, { waitUntil: "networkidle" });
  await ivan.getByText("Report this profile").click();
  await ivan.getByLabel("What is wrong?").last().fill("That is not Polly");
  await ivan.getByRole("button", { name: "Send report" }).last().click();
  await expect(ivan.getByText("Our staff will look at it.")).toBeVisible();
  await staff.goto("/admin/reports", { waitUntil: "networkidle" });
  const card = staff.locator("div", { hasText: "That is not Polly" }).filter({ has: staff.getByRole("button", { name: "Remove it" }) }).last();
  await expect(card.getByRole("link", { name: "portrait: Polly at a site visit" })).toBeVisible();
  await card.getByLabel(/Your reason/).fill("The portrait shows somebody else");
  await card.getByRole("button", { name: "Remove it" }).click();
  await expect(staff.getByText("Saved.", { exact: false }).first()).toBeVisible();
  expect((await ivan.request.get(profile)).status()).toBe(404);
  await polly.goto("/app/notifications");
  await expect(polly.getByText("Staff removed the pictures and the")).toBeVisible();
});
