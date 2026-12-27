import { expect, test } from "@playwright/test";

// The page itself must never scroll sideways. A table or a row of tabs may, inside its own box.
const PAGES = [
  "/",
  "/marketplace",
  "/marketplace?tab=developments",
  "/marketplace/developments/sneinton-seven-bed-hmo",
  "/marketplace/operators/fernhollow",
  "/marketplace/compare",
  "/demo/investor",
  "/demo/operator",
  "/demo/introductions?start=sneinton-seven-bed-hmo",
  "/demo/loan",
  "/demo/investor/report",
  "/demo/operator/record",
  "/pricing",
  "/launch",
  "/early-access",
  "/early-access/operators",
  "/early-access/privacy",
];

for (const width of [320, 375, 390, 430, 768, 1024, 1440, 1920]) {
  test(`no page scrolls sideways at ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Sets its own widths");
    await page.setViewportSize({ width, height: 844 });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator("h1:visible").first()).toBeVisible();
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}
