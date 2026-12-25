import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NUMBER_PARTS, numberText } from "./numbers";

const row = (name: string, side: string, amount: number | null, hidden = false) => ({ name, side, amount, hidden });

describe("staff numbers", () => {
  it("adds counts, never shares or times", () => {
    const rows = [row("applied", "investor", 9), row("applied", "operator", 3), row("approved_percent", "investor", 50), row("approved_percent", "operator", 100), row("days_to_decide", "investor", 1)];
    expect(numberText(rows, "applied")).toBe("12 (investors 9, operators 3)");
    expect(numberText(rows, "approved_percent", "percent")).toBe("investors 50%, operators 100%");
    expect(numberText(rows, "days_to_decide", "days")).toBe("investors 1 day");
  });
  it("says when a total is hidden, and when there is nothing", () => {
    expect(numberText([row("use_search", "", null, true)], "use_search")).toBe("Too few to show");
    expect(numberText([], "connections")).toBe("0");
    expect(numberText([], "days_to_connection", "days")).toBe("Nothing yet");
    expect(numberText([], "monthly_income_pounds", "pounds")).toBe("£0");
  });
  it("has words for every total the database works out", () => {
    const sql = readFileSync("supabase/migrations/20261225000550_account_and_billing.sql", "utf8");
    const named = new Set(NUMBER_PARTS.flatMap((p) => p.rows.map(([n]) => n)));
    const start = sql.indexOf("create function public.staff_numbers()");
    for (const [, name] of sql.slice(start, sql.indexOf("$$;", start)).matchAll(/(?:union all )select '([a-z_]+)',/g)) expect(named).toContain(name);
    const [, list] = sql.match(/name in \(('home'[\s\S]*?)\)\),/)!;
    const counts = [...list.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(counts).toHaveLength(15);
    for (const c of counts) expect(named.has(`visit_${c}`) || named.has(`use_${c}`), c).toBe(true);
  });
});
