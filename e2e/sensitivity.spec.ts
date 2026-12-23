import { expect, test } from "@playwright/test";

// Phase 6: every development lets a visitor test their own assumptions.
test("sensitivity panel recalculates as assumptions change and never shows a rate on the listing", async ({ page }) => {
  await page.goto("/marketplace/developments/sneinton-seven-bed-hmo");
  // Typing the same value twice changes nothing, so a retry alone cannot recover a value typed before React hydrates.
  await page.waitForLoadState("networkidle");
  const panel = page.locator("[data-testid=sensitivity]:visible");
  await expect(panel.getByRole("heading", { name: "Test your own assumptions" })).toBeVisible();

  const surplus = panel.getByTestId("sens-surplus");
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

  const text = await page.locator("main:visible").innerText();
  for (const banned of ["% a year", "% p.a", "% return", "interest rate:", "yield"]) {
    expect(text.toLowerCase()).not.toContain(banned.toLowerCase());
  }
});
