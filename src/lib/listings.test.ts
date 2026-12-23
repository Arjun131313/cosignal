import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, EXAMPLE_DRAFT } from "./marketplace/listing-draft";
import { canEdit, describeNotification, draftToRow, listingActions, listingProblems, parseListingForm, problemsByField, rowToDraft } from "./listings";

const form = (v: Record<string, string>) => (k: string) => v[k] ?? "";

describe("real listings", () => {
  it("survives the trip to the database and back", () => {
    expect(rowToDraft(draftToRow(EXAMPLE_DRAFT))).toEqual(EXAMPLE_DRAFT);
    expect(rowToDraft(draftToRow(EMPTY_DRAFT))).toEqual(EMPTY_DRAFT);
  });

  it("reads pounds and percentages as people type them, and keeps an incomplete draft", () => {
    const { draft, errors } = parseListingForm(form({ title: " HMO ", purchasePrice: "£190,000", refinanceLtv: "75%", strategy: "HMO" }));
    expect(errors).toEqual({});
    expect(draft).toMatchObject({ title: "HMO", purchasePrice: 190_000, refinanceLtv: 0.75, strategy: "HMO", region: "" });
    expect(listingProblems(draftToRow(draft)).length).toBeGreaterThan(0);
  });

  it("refuses values that cannot be stored and options that do not exist", () => {
    const { draft, errors } = parseListingForm(form({ purchasePrice: "lots", gdv: "-5", strategy: "Casino", title: "x".repeat(121) }));
    expect(Object.keys(errors).sort()).toEqual(["gdv", "purchasePrice", "title"]);
    expect(draft.strategy).toBe("");
  });

  it("puts each problem beside its box", () => {
    const e = problemsByField([{ field: "costs", message: "a" }, { field: "title", message: "b" }]);
    expect(e).toEqual({ operatorContribution: ["a"], title: ["b"] });
  });

  it("only allows editing before checks, and never reopens a closed listing", () => {
    expect((["draft", "in_review", "changes_requested", "published", "closed"] as const).filter(canEdit)).toEqual(["draft", "changes_requested"]);
    expect(listingActions("closed")).toEqual([]);
  });

  it("notifications never invent a link", () => {
    expect(describeNotification("listing_published", "abc").href).toBe("/app/listings/abc");
    expect(describeNotification("deal_update", "abc").href).toBe("/app/deals/abc#updates");
    expect(describeNotification("extension_asked", "abc").href).toBe("/app/deals/abc#repayment");
    expect(describeNotification("security_recorded", "abc").href).toBe("/app/deals/abc#terms");
    expect(describeNotification("account_closed", "abc").href).toBe("/app/deals/abc");
    for (const kind of ["loan_joined", "loan_step_confirm", "loan_step_dispute", "loan_step_delay", "loan_step_evidence", "loan_step_cancel", "loan_name_changed"]) {
      expect(describeNotification(kind, "abc").href).toBe("/app/deals/abc");
    }
    expect(describeNotification("loan_message", "abc").href).toBe("/app/deals/abc/messages");
    expect(describeNotification("loan_message", null).href).toBeNull();
    expect(describeNotification("something_new", "abc").href).toBeNull();
  });
});
