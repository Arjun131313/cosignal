import { expect, type Locator, type Page } from "@playwright/test";
import { approveTestLogins } from "./people";

/** An operator writes a listing with every field filled in. Returns its id. A company can belong to one member only, so each journey needs its own. */
export async function draftListing(page: Page, title: string, company: string): Promise<string> {
  await page.goto("/app/company", { waitUntil: "networkidle" });
  await page.getByLabel(/company number/i).fill(company);
  await page.getByRole("button", { name: /check/i }).first().click();
  await expect(page.getByTestId("scoped-badge").first()).toBeVisible();
  await page.goto("/app/listings/new", { waitUntil: "networkidle" });
  for (const [label, value] of [
    ["Title", title],
    ["Short description", "A four-bed terrace converted into a licensed HMO."],
    ["Town", "Long Eaton"],
    ["Purchase price (£)", "190000"],
    ["Works budget (£)", "85000"],
    ["Fees, finance and contingency (£)", "25000"],
    ["Expected finished value (£)", "380000"],
    ["Your own money in the project (£)", "60000"],
    ["Smallest loan considered (£)", "20000"],
    ["Loan length (months)", "15"],
  ])
    await page.getByLabel(label).fill(value);
  await page.getByLabel("Strategy").selectOption("HMO");
  await page.getByLabel("Property type").selectOption("Terraced house");
  await page.getByLabel("Region").selectOption("East Midlands");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/app\/listings\/[0-9a-f-]{36}$/);
  return page.url().split("/").pop()!;
}

export async function sendAndPublish(operator: Page, staff: Page, title: string, check?: (card: Locator) => Promise<void>) {
  await operator.waitForLoadState("networkidle");
  await operator.getByRole("button", { name: "Save and send for checks" }).click();
  await expect(operator.getByText("Being checked", { exact: true })).toBeVisible();
  await staff.goto("/admin/listings", { waitUntil: "networkidle" });
  const card = staff.getByRole("region", { name: title });
  await check?.(card);
  await card.getByLabel(/What you checked/).fill("Wording, company and files checked.");
  await card.getByRole("button", { name: "Checked: publish" }).click();
  await expect(staff.getByText("Published. The operator has been told.")).toBeVisible();
  // Investors find it only once both sides are approved members.
  approveTestLogins();
}
