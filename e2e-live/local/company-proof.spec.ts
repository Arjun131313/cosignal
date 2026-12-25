import { expect, test, type Page } from "@playwright/test";
import { approveTestLogins, isLocal, noA11yProblems, person } from "./people";

/** A code posted to the registered office shows that an operator runs a company, with made-up people and a made-up company on the LOCAL copy. */
test.skip(!isLocal, "local copy not running");
test.describe.configure({ mode: "serial" });

let pat: Page, sam: Page, ina: Page;
let profile = "";

test("an operator links a company and asks for a letter", async ({ browser }) => {
  test.setTimeout(120_000);
  pat = await person(browser, "Pat Proof", { roles: ["operator"], sandbox: true });
  sam = await person(browser, "Sam Staff", { staff: "admin" });
  ina = await person(browser, "Ina Investor", { roles: ["investor"], sandbox: true });

  await pat.goto("/app/company", { waitUntil: "networkidle" });
  await pat.getByLabel(/company number/i).fill("ZZ000005");
  await pat.getByRole("button", { name: /check/i }).first().click();
  await pat.getByRole("button", { name: "Ask for a letter" }).click();
  await expect(pat.getByText("A member of staff will post it to", { exact: false })).toBeVisible();
  await noA11yProblems(pat);
});

test("staff write the letter, which names the operator and shows the code once", async () => {
  await sam.goto("/admin/companies", { waitUntil: "networkidle" });
  await expect(sam.getByText("A made-up test company. Do not post this letter.")).toBeVisible();
  profile = (await sam.getByRole("link", { name: "Pat Proof" }).getAttribute("href"))!.replace("/admin/members/", "/operators/");
  await sam.getByRole("button", { name: "Write the letter" }).click();
  const letter = sam.getByRole("article", { name: "Letter to print" });
  await expect(letter).toContainText("Pat Proof has an account");
  await expect(letter).toContainText("do not give anyone the code");
  await noA11yProblems(sam);
});

test("a wrong code is refused, and the right one shows on the profile an investor sees", async () => {
  const code = (await sam.getByTestId("letter-code").innerText()).trim();
  // Someone who is not approved is shown nothing about them, not even a name.
  await ina.goto(profile);
  await expect(ina.getByText("For approved members")).toBeVisible();
  await expect(ina.locator("main").getByText("Pat Proof")).toHaveCount(0);
  approveTestLogins("Ina Investor", "Pat Proof");
  await ina.goto(profile);
  await expect(ina.getByText(/^Not shown that this person runs/)).toBeVisible();

  await pat.goto("/app/company", { waitUntil: "networkidle" });
  await pat.getByRole("textbox", { name: "Code from the letter" }).fill("AAAA-AAAA-AAAA");
  await pat.getByRole("button", { name: "Enter code" }).click();
  await expect(pat.getByText("That code is not right.", { exact: false })).toBeVisible();
  await pat.getByRole("textbox", { name: "Code from the letter" }).fill(code.toLowerCase());
  await pat.getByRole("button", { name: "Enter code" }).click();
  await expect(pat.getByText("You entered the code from our letter", { exact: false })).toBeVisible();
  await noA11yProblems(pat);

  await ina.reload();
  await expect(ina.getByText(/^Received our letter at/)).toBeVisible();
  await expect(ina.getByText("It does not prove their identity", { exact: false })).toBeVisible();
  await noA11yProblems(ina);
  await sam.goto("/admin/companies");
  await expect(sam.getByText("No letters to write.")).toBeVisible();
});

test("only staff can open the letters page", async () => {
  await ina.goto("/admin/companies");
  await expect(ina).toHaveURL(/\/app$/);
});

test("an administrator removes a wrong link, and the operator is told", async () => {
  await sam.goto(profile.replace("/operators/", "/admin/members/"), { waitUntil: "networkidle" });
  await noA11yProblems(sam);
  await sam.getByLabel("Why are you removing it?").fill("The real directors wrote to us (fictional).");
  await sam.getByRole("button", { name: "Remove company" }).click();
  await expect(sam.getByRole("button", { name: "Remove company" })).toHaveCount(0);
  await pat.goto("/app/notifications");
  await expect(pat.getByText("Our staff removed a company from your account.", { exact: false })).toBeVisible();
  await ina.reload();
  await expect(ina.getByText(/^Received our letter at/)).toHaveCount(0);
});
