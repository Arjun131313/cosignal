import { describe, expect, it } from "vitest";
import type { MilestoneStateRow, MyDealRow, RepaymentRow } from "./database.types";
import { attentionItems, confirmedShare, previewText, upcomingRepayments } from "./member-dashboard";

const TODAY = "2026-12-18";

const deal = (o: Partial<MyDealRow>): MyDealRow => ({
  id: "d1", title: "Loan", status: "active", my_side: "investor", counterparty_id: "x", counterparty_name: "Fictional Homes Ltd",
  is_creator: true, invite_expires_at: null, created_at: "2026-10-01T00:00:00Z", accepted_at: "2026-10-02T00:00:00Z", ...o,
});
const step = (o: Partial<MilestoneStateRow>): MilestoneStateRow => ({
  id: "m", deal_id: "d1", pos: 1, title: "Funds transferred independently", status: "pending", operator_position: null, investor_position: null, ...o,
});
const repay = (o: Partial<RepaymentRow>): RepaymentRow => ({
  deal_id: "d1", title: "Loan", my_side: "investor", deal_status: "active", amount_pounds: 50000, start_on: "2026-01-01", due_on: "2027-06-01",
  terms_match: true, outcome: "outstanding", next_step_pos: null, next_step_title: null, next_step_status: null, delay_reported: false, disputed: false, ...o,
});

describe("attentionItems", () => {
  it("asks me to answer a step only when the other side confirmed and I have not", () => {
    const deals = [deal({ id: "a", title: "Alpha", my_side: "investor" })];
    const states = new Map([
      ["a", [
        step({ id: "1", status: "one_party", operator_position: "confirm" }),
        step({ id: "2", title: "Works started", status: "one_party", investor_position: "confirm" }),
      ]],
    ]);
    const items = attentionItems(deals, states, [], TODAY);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "confirm", dealId: "a" });
    expect(items[0].detail).toContain("Funds transferred independently");
  });

  it("works from the operator side too", () => {
    const deals = [deal({ id: "a", my_side: "operator" })];
    const states = new Map([["a", [step({ status: "one_party", investor_position: "confirm" })]]]);
    expect(attentionItems(deals, states, [], TODAY).map((i) => i.kind)).toEqual(["confirm"]);
  });

  it("puts overdue first, then disputes, then steps to answer, delays, soon-due and invites", () => {
    const deals = [
      deal({ id: "a", title: "A" }),
      deal({ id: "b", title: "B", status: "invited", counterparty_id: null }),
      deal({ id: "w", title: "W", status: "withdrawn" }),
    ];
    const states = new Map([
      ["a", [
        step({ id: "1", status: "delayed" }),
        step({ id: "2", status: "disputed" }),
        step({ id: "3", status: "one_party", operator_position: "confirm" }),
      ]],
      ["w", [step({ status: "disputed" })]],
    ]);
    const repayments = [
      repay({ deal_id: "a", title: "A", due_on: "2026-12-01", outcome: "overdue" }),
      repay({ deal_id: "c", title: "C", due_on: "2026-12-28" }),
      repay({ deal_id: "d", title: "D", due_on: "2027-05-01" }),
    ];
    const kinds = attentionItems(deals, states, repayments, TODAY).map((i) => i.kind);
    expect(kinds).toEqual(["overdue", "disputed", "confirm", "delayed", "due_soon", "invite"]);
  });

  it("says how many days are left or have passed", () => {
    const items = attentionItems([], new Map(), [repay({ due_on: "2026-12-01", outcome: "overdue" }), repay({ deal_id: "e", due_on: "2026-12-19" })], TODAY);
    expect(items[0].detail).toContain("17 days ago");
    expect(items[1].detail).toBe("Repayment due in 1 day");
  });

  it("leaves out repaid loans and invites in the repayment list", () => {
    const rows = [repay({ outcome: "repaid_on_time", due_on: "2026-12-20" }), repay({ deal_status: "invited", due_on: "2026-12-20" })];
    expect(attentionItems([], new Map(), rows, TODAY)).toEqual([]);
  });
});

describe("upcomingRepayments", () => {
  it("lists open loans soonest first, capped", () => {
    const rows = [
      repay({ deal_id: "late", due_on: "2027-09-01" }),
      repay({ deal_id: "soon", due_on: "2027-01-01" }),
      repay({ deal_id: "done", due_on: "2026-01-01", outcome: "repaid" }),
      repay({ deal_id: "over", due_on: "2026-11-01", outcome: "overdue" }),
    ];
    expect(upcomingRepayments(rows, 2).map((r) => r.deal_id)).toEqual(["over", "soon"]);
  });
});

describe("confirmedShare", () => {
  it("counts steps confirmed by both, ignoring cancelled ones", () => {
    const states = new Map([
      ["a", [step({ status: "both" }), step({ status: "evidence" }), step({ status: "one_party" }), step({ status: "cancelled" })]],
      ["b", [step({ status: "pending" })]],
    ]);
    expect(confirmedShare(states)).toEqual({ both: 2, total: 4 });
  });
});

describe("previewText", () => {
  it("flattens and shortens message previews", () => {
    expect(previewText("Hello\n\nthere")).toBe("Hello there");
    const long = previewText("a ".repeat(100), 20);
    expect(long.length).toBeLessThanOrEqual(20);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("repayment plans and requests for more time", () => {
  const ask = { id: "x", deal_id: "d", was_due_on: "2027-01-10", new_due_on: "2027-04-10", reason: "", removed_at: null, asked_at: "2026-12-10", answer: null, answered_at: null };
  const soon = (over: Partial<RepaymentRow>) => repay({ deal_id: "d", due_on: "2027-01-10", terms_match: true, ...over });
  const kinds = (rows: RepaymentRow[], extensions: (typeof ask)[], planned: string[] = []) => attentionItems([], new Map(), rows, TODAY, { extensions, planned: new Set(planned) }).map((i) => i.kind);
  it("asks the lender to answer, and the operator for a plan, each only on their own side", () => {
    expect(kinds([soon({ my_side: "investor" })], [ask])).toContain("extension");
    expect(kinds([soon({ my_side: "operator" })], [ask])).toContain("plan");
    expect(kinds([soon({ my_side: "operator" })], [ask])).not.toContain("extension");
    expect(kinds([soon({ my_side: "operator" })], [], ["d"])).not.toContain("plan");
  });
});
