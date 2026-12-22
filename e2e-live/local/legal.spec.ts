import { expect, test } from "@playwright/test";
import { isLocal, noA11yProblems, person } from "./people";

test.skip(!isLocal, "local copy not running");

test("staff can read the draft privacy notice and terms, with every blank marked", async ({ browser }) => {
  test.setTimeout(60_000);
  const lena = await person(browser, "Lena Legal", { staff: "admin" });
  await lena.getByRole("link", { name: "Privacy notice and member terms" }).click();
  await expect(lena.getByRole("heading", { name: "Privacy notice", level: 1 })).toBeVisible();
  await expect(lena.getByText("Draft: visitors cannot see this")).toBeVisible();
  const count = await lena.locator("mark").count();
  await expect(lena.getByText(`${count} blanks, marked below`, { exact: false })).toBeVisible();
  await noA11yProblems(lena);
  await lena.setViewportSize({ width: 390, height: 844 });
  expect(await lena.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await noA11yProblems(lena);
  await lena.getByRole("link", { name: "Read the member terms" }).click();
  await expect(lena.getByRole("heading", { name: "Member terms", level: 1 })).toBeVisible();
  await noA11yProblems(lena);
});
