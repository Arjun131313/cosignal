import { describe, expect, it } from "vitest";
import { FILE_KINDS, USUAL_PAPERS, fileProblem, filterContacts, formatSize, introActions, introEvent, introNote, introStage, looksLikePdf, meetingCalendar, meetingStatus, missingPapers, otherLabel, paperStatus, parsePreferences, relationshipFigures, shareValue, sharedLines, ukMoment } from "./member-introductions";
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
    f.set("fundsFrom", "2027-02-31x");
    expect(parsePreferences(f).errors.fundsFrom).toBeDefined();
    f.set("fundsFrom", "2027-03-01");
    expect(parsePreferences(f).row.funds_from).toBe("2027-03-01");
  });

  it("notifications link to the introduction and hold no names", () => {
    expect(describeNotification("introduction_message", "x")).toEqual({ text: "You have a new message.", href: "/app/introductions/x" });
  });
});

it("puts an agreed viewing in a calendar, at the right moment and without a name", () => {
  const file = meetingCalendar({ id: "m1", kind: "viewing", starts_at: "2027-07-01T13:00:00+00:00", minutes: 45, place: "1 Made Up Street, Leeds\rATTENDEE:x" }, "Gablevest", "https://example.test/x", new Date("2027-06-01T00:00:00Z"));
  expect(file).toContain("DTSTART:20270701T130000Z\r\nDTEND:20270701T134500Z");
  // Nobody can slip a line of their own into the file.
  expect(file).toContain("LOCATION:1 Made Up Street\\, Leeds\\nATTENDEE:x");
  expect(file).toContain("SUMMARY:Viewing of the property (Gablevest)");
});

describe("how far an introduction has got", () => {
  const base = { side: "investor", started_by: "investor", status: "accepted", stage: "diligence", i_agreed: false, they_agreed: false, question_open: false } as const;
  it("says agreed only when both sides do", () => {
    expect(introStage(base).label).toBe("Due diligence");
    expect(introStage({ ...base, i_agreed: true })).toEqual({ label: "You say terms agreed", tone: "amber" });
    expect(introStage({ ...base, i_agreed: true, they_agreed: true })).toEqual({ label: "Both say terms agreed", tone: "signal" });
    expect(introStage({ ...base, status: "requested", question_open: true }).label).toBe("More information wanted");
    expect(introStage({ ...base, status: "ended" }).label).toBe("Ended");
  });
  it("tells the history from the reader's side", () => {
    expect(introEvent({ side: "investor", kind: "paused" }, "investor")).toBe("You paused it");
    expect(introEvent({ side: "investor", kind: "paused" }, "operator")).toBe("The investor paused it");
    expect(introEvent({ side: "staff", kind: "ended" }, "operator")).toBe("Our staff ended the introduction");
  });
  it("shows the exact words that would be shared, and never an amount", () => {
    const p = { strategies: ["HMO"], property_types: [], regions: ["Wales"], security: [], months_min: 6, months_max: 12, amount_max: 50000 };
    expect(shareValue("strategies", p)).toBe("HMO");
    expect(shareValue("security", p)).toBeNull();
    expect(sharedLines({ strategies: ["HMO"], months: [6, 12] })).toEqual([{ label: "Kinds of project", value: "HMO" }, { label: "Loan length", value: "6 to 12 months" }]);
  });
});

describe("meetings", () => {
  it("reads typed times as UK time, in winter and summer", () => {
    expect(ukMoment("2027-01-15T14:00")).toBe("2027-01-15T14:00:00.000Z");
    expect(ukMoment("2027-07-15T14:00")).toBe("2027-07-15T13:00:00.000Z");
    expect(ukMoment("tomorrow")).toBeNull();
  });
  it("says who has to answer", () => {
    const m = { status: "proposed", proposed_by: "operator", starts_at: "2027-01-15T14:00:00Z" } as const;
    expect(meetingStatus(m, "investor", new Date("2027-01-01"))).toBe("Waiting for you");
    expect(meetingStatus(m, "investor", new Date("2027-02-01"))).toBe("Never answered");
  });
});

describe("papers", () => {
  const f = { replaced: false, expires_on: null, open_to_investor: true, question_open: false, my_state: null, last_opened_at: "2027-01-01" };
  it("never treats opening as reviewing", () => {
    expect(paperStatus(f, "investor", "2027-01-02").label).toBe("Opened");
    expect(paperStatus({ ...f, my_state: "contents_reviewed" }, "investor", "2027-01-02").label).toBe("You went through it");
    expect(paperStatus({ ...f, my_state: "reviewed", expires_on: "2027-01-01" }, "investor", "2027-01-02").label).toBe("Ran out on 1 January 2027");
    expect(paperStatus({ ...f, open_to_investor: false }, "investor", "2027-01-02").label).toBe("Ask the operator to open it");
  });
  it("lists the usual papers that are missing", () => {
    expect(missingPapers([{ kind: "Valuation", replaced: false }, { kind: "Title", replaced: true }])).toEqual(USUAL_PAPERS.filter((k) => k !== "Valuation"));
    expect(USUAL_PAPERS.every((k) => (FILE_KINDS as readonly string[]).includes(k))).toBe(true);
  });
});

describe("the operator's list of investors", () => {
  const c = { id: "1", label: "Investor INV-1", named: false, stage: "new", follow_up_on: null, tags: ["HMO"], introductions: 1, open_introductions: 1, loan_ids: ["a", "b"], developments: ["Mill flats"], open_tasks: 0, next_task_on: null, last_contact_at: null, created_at: "2027-01-01" } as const;
  it("filters by words, stage and label", () => {
    const rows = [{ ...c, tags: [...c.tags], loan_ids: [...c.loan_ids], developments: [...c.developments] }];
    expect(filterContacts(rows, { q: "mill" })).toHaveLength(1);
    expect(filterContacts(rows, { stage: "closed" })).toHaveLength(0);
    expect(filterContacts(rows, { tag: "HMO", q: "inv-1" })).toHaveLength(1);
  });
  it("gives a usual answer time only from three answers", () => {
    const i = (days: number) => ({ side: "operator", started_by: "investor", status: "accepted", created_at: "2027-01-01T00:00:00Z", accepted_at: new Date(Date.UTC(2027, 0, 1 + days)).toISOString(), closed_at: null }) as const;
    expect(relationshipFigures([i(1), i(2)], []).usualAnswer).toBeNull();
    expect(relationshipFigures([i(0), i(2), i(9)], [{ loan_ids: ["a", "b"] }])).toMatchObject({ usualAnswer: "about 2 days", repeat: 1, lenders: 1, accepted: 3 });
  });
});
