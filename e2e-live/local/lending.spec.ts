import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { isLocal, noA11yProblems, person } from "./people";

test.skip(!isLocal, "local copy not running");

test("an investor keeps track of a loan the operator never joined, and gets a yearly summary", async ({ browser }) => {
  test.setTimeout(120_000);
  const ivy = await person(browser, "Ivy Sand", { roles: ["investor"] });
  await ivy.goto("/app/deals/new", { waitUntil: "networkidle" });
  await ivy.getByLabel("Name for this loan").fill("Quay House (fictional)");
  await ivy.getByLabel("Amount lent (£)").fill("20000");
  await ivy.getByLabel("Interest rate agreed (% a year)").fill("8");
  await ivy.getByLabel("Term (months)").fill("12");
  await ivy.getByLabel("Start date").fill(new Date(Date.now() - 300 * 86_400_000).toISOString().slice(0, 10));
  await ivy.getByRole("button", { name: "Start the record and get a code" }).click();
  await expect(ivy.getByTestId("invite-code")).toBeVisible();

  await ivy.goto("/app/lending", { waitUntil: "networkidle" });
  await expect(ivy.getByRole("region", { name: "Overview" })).toContainText("£20,000");
  await ivy.getByText("Say who you lent to").click();
  await ivy.getByLabel("Operator for Quay House (fictional)").fill("Fictional Quays Ltd");
  await ivy.getByRole("button", { name: "Save name" }).click();
  await expect(ivy.getByRole("list", { name: "Your lending by operator" }).getByText("Fictional Quays Ltd")).toBeVisible();

  const form = ivy.getByRole("form", { name: "Add a payment you received" });
  const today = new Date().toISOString().slice(0, 10);
  await form.getByLabel("Date received").fill(today);
  await form.getByLabel("Interest (£)").fill("lots");
  await form.getByRole("button", { name: "Add payment" }).click();
  await expect(form.getByText("Enter amounts in pounds", { exact: false })).toBeVisible();
  await form.getByLabel("Interest (£)").fill("400.50");
  await form.getByRole("button", { name: "Add payment" }).click();
  await expect(ivy.getByRole("list", { name: "Payments you received" })).toContainText("£400.50 interest");
  await noA11yProblems(ivy);

  await ivy.getByRole("link", { name: /^Summary for the/ }).click();
  await expect(ivy.getByRole("row", { name: /Quay House/ })).toContainText("£400.50");
  await noA11yProblems(ivy);
  const [file] = await Promise.all([ivy.waitForEvent("download"), ivy.getByRole("link", { name: "Spreadsheet file" }).click()]);
  expect(await readFile((await file.path())!, "utf8")).toContain("Quay House (fictional),Fictional Quays Ltd,0.00,400.50");
});
