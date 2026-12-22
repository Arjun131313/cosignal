import { describe, expect, it } from "vitest";
import { businessSchema, businessStatement } from "./business";

describe("an operator's business", () => {
  const ok = { type: "sole_trader", tradingName: " Fern Builds ", address: "1 Made Up Street, Leeds, ZZ1 1ZZ", tradingSince: "2016" };
  it("needs a name, address and year when there is no company number", () => {
    expect(businessSchema.parse(ok)).toEqual({ type: "sole_trader", tradingName: "Fern Builds", address: ok.address, tradingSince: 2016 });
    for (const bad of [{ tradingName: "" }, { address: "Leeds" }, { tradingSince: "16" }, { tradingSince: "2999" }, { type: "limited_company" }]) expect(businessSchema.safeParse({ ...ok, ...bad }).success).toBe(false);
  });
  it("says there is no record to check, and that nobody has checked it", () => {
    const s = businessStatement({ business_type: "sole_trader", trading_name: "Fern Builds", trading_since: 2016 })!;
    expect(s.title).toBe("Sole trader: Fern Builds");
    expect(s.detail).toContain("no Companies House record to check");
    expect(s.limit).toMatch(/Self-reported.*not checked/);
    expect(businessStatement({ business_type: "partnership", trading_name: null, trading_since: null })!.title).toBe("Partnership");
    expect(businessStatement({ business_type: "limited_company", trading_name: null, trading_since: null })).toBeNull();
    expect(businessStatement({ business_type: null, trading_name: null, trading_since: null })).toBeNull();
  });
});
