import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { memberMenu, staffMenu } from "./app-menu";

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
  it("gives each side its own pages and never an empty group", () => {
    const op = memberMenu({ operator: true, investor: false, unread: 0 });
    const inv = memberMenu({ operator: false, investor: true, unread: 120 });
    expect(hrefs(op)).toContain("/app/properties");
    expect(hrefs(op)).not.toContain("/app/lending");
    expect(hrefs(inv)).toContain("/app/lending");
    expect(hrefs(inv)).not.toContain("/app/properties");
    expect(inv.flatMap((g) => g.items).find((i) => i.href === "/app/notifications")?.badge).toBe("99+");
    const none = memberMenu({ operator: false, investor: false, unread: 0 });
    expect([...op, ...inv, ...none].every((g) => g.items.length > 0)).toBe(true);
  });
  it("never lists a page twice, also for someone with both roles", () => {
    const all = hrefs(memberMenu({ operator: true, investor: true, unread: 0 }));
    expect(new Set(all).size).toBe(all.length);
  });
});
