import type { Page } from "@playwright/test";

/** Opens one view of a dashboard from its menu, the way a visitor would. */
export async function view(page: Page, id: string) {
  await page.locator(`nav a[href="#${id}"]:visible`).click();
  await page.locator(`[data-view="${id}"]`).waitFor({ state: "visible" });
}
