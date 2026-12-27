import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Automated accessibility checks (WCAG 2.2 A and AA) on every public page.
// Axe finds about a third of real problems; keyboard and screen-reader checks
// by a person are still needed before launch.
for (const path of ["/", "/demo", "/demo/loan", "/sample-profile", "/pricing", "/for-operators", "/for-lenders", "/sign-in", "/confirm-email", "/sign-up", "/sign-up?as=operator", "/join", "/early-access/application", "/early-access/leave", "/request-invitation", "/launch", "/early-access", "/early-access/operators", "/early-access/privacy", "/invitation", "/invitation/past-loans", "/marketplace", "/marketplace?view=map", "/marketplace?tab=operators", "/marketplace/operators/fernhollow", "/marketplace/developments/sneinton-seven-bed-hmo", "/marketplace/compare", "/marketplace/saved", "/demo/investor", "/demo/operator", "/credits", "/demo/join", "/demo/list", "/marketplace/investors", "/demo/introductions", "/demo/introductions?as=operator&id=INT-101", "/demo/admin", "/demo/investor/report", "/demo/operator/record", "/nope", "/how-it-works", "/verification", "/guides/investors", "/guides/operators", "/risks", "/complaints", "/cookies", "/accessibility", "/account-recovery", "/status", "/unavailable", "/about", "/trust", "/support", "/contact", ...["history", "discover", "messages", "reviews", "verification"].map((v) => `/demo/investor#${v}`), ...["enquiries", "updates", "calendar", "reviews", "verification"].map((v) => `/demo/operator#${v}`), "/demo/admin#accounts", "/demo/admin#audit"]) {
  test(`no automatic accessibility failures on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const summary = results.violations.map((v) => `${v.id}: ${v.nodes.length} (${v.nodes[0]?.target.join(" ")})`);
    expect(summary).toEqual([]);
  });
}
