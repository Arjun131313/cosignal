import { describe, expect, it } from "vitest";
import { fileProblem, formatSize, introActions, introNote, looksLikePdf, otherLabel, parsePreferences } from "./member-introductions";
import { describeNotification } from "./listings";

describe("real introductions", () => {
  it("never offers acceptance to the side that asked", () => {
    for (const side of ["investor", "operator"] as const) {
      expect(introActions({ side, started_by: side, status: "requested" }).map((a) => a.action)).toEqual(["withdraw"]);
      const other = side === "investor" ? "operator" : "investor";
      expect(introActions({ side, started_by: other, status: "requested" }).map((a) => a.action)).toEqual(["accept", "decline"]);
    }
    expect(introActions({ side: "investor", started_by: "operator", status: "declined" })).toEqual([]);
  });

  it("shows an operator a reference until the database gives a name", () => {
    expect(otherLabel({ side: "operator", other_name: null, investor_ref: "INV-1A2B" })).toBe("Investor INV-1A2B");
    expect(otherLabel({ side: "operator", other_name: "Ivy", investor_ref: "INV-1A2B" })).toBe("Ivy");
  });

  it("explains every status to both sides", () => {
    for (const status of ["requested", "accepted", "declined", "withdrawn", "ended"] as const)
      for (const side of ["investor", "operator"] as const) expect(introNote({ side, started_by: "investor", status })).toMatch(/\.$/);
  });

  it("accepts only PDFs of a sensible size", () => {
    expect(fileProblem({ name: "Valuation.PDF", size: 10 })).toBeNull();
    expect(fileProblem({ name: "a.exe", size: 10 })).toMatch(/PDF/);
    expect(fileProblem({ name: "a.pdf", size: 0 })).toMatch(/empty/);
    expect(fileProblem({ name: "a.pdf", size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
    expect(looksLikePdf(new TextEncoder().encode("%PDF-1.7 ..."))).toBe(true);
    expect(looksLikePdf(new TextEncoder().encode("MZ"))).toBe(false);
    expect(formatSize(1536 * 1024)).toBe("1.5 MB");
  });

  it("reads preferences, dropping options that do not exist", () => {
    const f = new FormData();
    f.append("strategies", "HMO");
    f.append("strategies", "Casino");
    f.set("monthsMin", "12");
    f.set("monthsMax", "6");
    const { row, errors } = parsePreferences(f);
    expect(row).toMatchObject({ findable: false, strategies: ["HMO"], regions: [] });
    expect(errors.monthsMax).toBeDefined();
  });

  it("notifications link to the introduction and hold no names", () => {
    expect(describeNotification("introduction_message", "x")).toEqual({ text: "You have a new message.", href: "/app/introductions/x" });
  });
});
