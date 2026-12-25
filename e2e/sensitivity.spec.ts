import { expect, test } from "@playwright/test";

// Phase 6: every development lets a visitor test their own assumptions.
test("sensitivity panel recalculates as assumptions change and never shows a rate on the listing", async ({ page }) => {
  await page.goto("/marketplace/developments/sneinton-seven-bed-hmo");
  // Typing the same value twice changes nothing, so a retry alone cannot recover a value typed before React hydrates.
  await page.waitForLoadState("networkidle");
  const panel = page.locator("[data-testid=sensitivity]:visible");
  await expect(panel.getByRole("heading", { name: "Test your own assumptions" })).toBeVisible();

  const surplus = panel.getByTestId("sens-surplus");
  // The named scenarios each change several things at once, and say what.
  await panel.getByRole("button", { name: "Severe" }).click();
  await expect(panel.getByTestId("sens-scenario")).toContainText("value falls 20%, build costs 25% over, 9 months late, new loan at 60% of value");
  await expect(surplus).toContainText("Shortfall−£106,650");
  await panel.getByRole("button", { name: "As planned" }).click();
  await panel.getByText("Change the numbers yourself").click();
  const before = (await surplus.textContent()) ?? "";

  // A 20% fall in value turns the Sneinton surplus into a shortfall.
  // Retried because a fill before hydration is reset by React.
  await expect(async () => {
    await panel.getByLabel("Finished value falls by").fill("0.2");
    await expect(surplus).toContainText("Shortfall", { timeout: 1000 });
  }).toPass();
  expect((await surplus.textContent()) ?? "").not.toBe(before);

  // An interest assumption adds to what is owed at exit.
  const afterFall = (await surplus.textContent()) ?? "";
  await panel.getByLabel("Interest to test, in per cent each year").fill("10");
  await expect(surplus).not.toHaveText(afterFall);

  // Reset restores the listing's own figures.
  await panel.getByRole("button", { name: /reset/i }).click();
  await expect(surplus).toHaveText(before);
  await expect(panel.getByLabel("Interest to test, in per cent each year")).toHaveValue("0");

  // Rent decides a refinance as much as value does.
  await expect(panel.getByTestId("sens-icr")).toContainText("Rent limit unknown");
  await expect(surplus).toContainText("with the rent not tested");
  await panel.getByLabel("Monthly rent to test (£)").fill("1000");
  await panel.getByLabel("Rate the new lender tests against, in per cent each year").fill("8");
  await expect(panel.getByTestId("sens-raises")).toContainText("£120,000");
  await expect(surplus).toContainText("Shortfall−£200,000");
  await expect(panel.getByTestId("sens-breakeven")).toContainText("None");

  const text = await page.locator("main:visible").innerText();
  for (const banned of ["% a year", "% p.a", "% return", "interest rate:", "yield"]) {
    expect(text.toLowerCase()).not.toContain(banned.toLowerCase());
  }
});
