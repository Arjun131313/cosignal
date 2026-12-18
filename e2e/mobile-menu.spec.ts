import { expect, test } from "@playwright/test";

test("the small-screen menu opens, links work and Escape closes it", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The menu button only shows on small screens.");
  await page.goto("/");
  const button = page.getByRole("button", { name: "Open menu" });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  const menu = page.getByTestId("mobile-menu");
  await expect(menu).toBeVisible();
  await expect(page.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await menu.getByRole("link", { name: "For operators" }).click();
  await expect(page).toHaveURL(/\/for-operators$/);
  // Next keeps the previous page mounted but hidden, so count only visible menus.
  await expect(page.locator("[data-testid=mobile-menu]:visible")).toHaveCount(0);
});
