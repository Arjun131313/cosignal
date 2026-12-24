import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { memberMenu, memberSections, sectionTabs, staffMenu } from "./app-menu";

const hrefs = (groups: ReturnType<typeof staffMenu>) => groups.flatMap((g) => g.items.map((i) => i.href));

describe("staff menu", () => {
  it("has every page of the staff area, so none can only be found from the console", () => {
    const root = join(process.cwd(), "src/app/admin");
    const pages = readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(join(root, d.name, "page.tsx")))
      .map((d) => `/admin/${d.name}`);
    expect(pages.length).toBeGreaterThan(8);
    expect(hrefs(staffMenu(true))).toEqual(expect.arrayContaining(pages));
  });
  it("shows the activity log to administrators only", () => {
    expect(hrefs(staffMenu(true))).toContain("/admin/activity");
    expect(hrefs(staffMenu(false))).not.toContain("/admin/activity");
  });
});

describe("member menu", () => {
  const both = { operator: true, investor: true };
  const op = { operator: true, investor: false };
  const inv = { operator: false, investor: true };
  it("is short enough to read at a glance", () => {
    for (const who of [op, inv, both]) expect(hrefs(memberMenu({ ...who, finding: true, unread: 0 })).length).toBeLessThanOrEqual(8);
  });
  it("leaves out finding people while that is switched off for the member", () => {
    expect(hrefs(memberMenu({ ...op, finding: false, unread: 0 }))).not.toContain("/app/listings");
    expect(hrefs(memberMenu({ ...op, finding: true, unread: 0 }))).toContain("/app/listings");
  });
  it("gives each side its own pages", () => {
    const pages = (who: typeof op) => memberSections(who).flatMap((s) => s.pages.map((p) => p.href));
    expect(pages(op)).toContain("/app/monthly-updates");
    expect(pages(op)).not.toContain("/app/lending");
    expect(pages(inv)).toContain("/app/lending");
    expect(pages(inv)).not.toContain("/app/monthly-updates");
    const all = pages(both);
    expect(new Set(all).size).toBe(all.length);
  });
  it("caps the unread count", () => {
    expect(memberMenu({ ...inv, finding: false, unread: 120 })[0].items.find((i) => i.href === "/app/notifications")?.badge).toBe("99+");
  });
  it("reaches every page of the member area from a section, a tab or a known page", () => {
    const root = join(process.cwd(), "src/app/app");
    const found = readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(join(root, d.name, "page.tsx")))
      .map((d) => `/app/${d.name}`);
    const sections = memberSections(both);
    const linked = [...sections.map((s) => s.href), ...sections.flatMap((s) => s.pages.map((p) => p.href)), "/app/notifications"];
    // Opened from Home, from Repayment dates and once at sign-up.
    const elsewhere = ["/app/start", "/app/reports", "/app/onboarding"];
    expect(found.filter((p) => !linked.includes(p) && !elsewhere.includes(p))).toEqual([]);
  });
  it("shows tabs on a section's own pages and not on one loan", () => {
    const s = memberSections(op);
    expect(sectionTabs(s, "/app/repayments")?.map((p) => p.label)).toEqual(["Your loans", "Repayment dates", "Monthly updates", "Past loans"]);
    expect(sectionTabs(s, "/app/deals/123")).toBeNull();
    expect(sectionTabs(s, "/app/properties")).toBeNull();
  });
});
