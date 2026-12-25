import { describe, expect, it } from "vitest";
import { NOT_ASKED, UPLOADS, setupProgress, setupSteps, type SetupFacts } from "./setup";

const facts = (o: Partial<SetupFacts>): SetupFacts => ({
  roles: ["investor"], twoStepOn: false, country: null, location: null, bio: null, companyChecked: false, noCompanyToCheck: false, projectsAdded: 0, questionsAnswered: false, dealStatuses: [], listingStatuses: [], preferencesSaved: false, checksOpen: false, applied: false, ...o,
});
const keys = (o: Partial<SetupFacts>, optional: boolean) => setupSteps(facts(o)).filter((s) => s.optional === optional).map((s) => s.key);
const step = (o: Partial<SetupFacts>, key: string) => setupSteps(facts(o)).find((s) => s.key === key)!;

describe("setupSteps", () => {
  it("asks an investor for their answers and a loan, and marks the rest optional", () => {
    expect(keys({}, false)).toEqual(["questions", "loan"]);
    expect(keys({}, true)).toEqual(["two-step", "preferences"]);
  });

  it("takes an operator through two-step, company, profile and a first loan, in that order", () => {
    expect(keys({ roles: ["operator"] }, false)).toEqual(["two-step", "company", "profile", "loan"]);
    expect(keys({ roles: ["operator"] }, true)).toEqual(["projects", "listing"]);
  });

  it("gives someone with both roles every step once", () => {
    expect(setupSteps(facts({ roles: ["investor", "operator"] })).map((s) => s.key)).toEqual(["two-step", "company", "profile", "questions", "loan", "projects", "listing", "preferences"]);
  });

  it("asks people to apply only while checks are open, and says nothing is uploaded", () => {
    expect(keys({ checksOpen: true }, false)).toEqual(["questions", "loan", "checks"]);
    expect(step({ checksOpen: true, roles: ["investor"] }, "checks").need).toContain("proof of funds");
    expect(step({ checksOpen: true, applied: true }, "checks").done).toBe(true);
  });

  it("needs nothing from a builder", () => {
    expect(keys({ roles: ["builder"] }, false)).toEqual([]);
    expect(setupProgress(setupSteps(facts({ roles: ["builder"] })))).toEqual({ needed: 0, done: 0, left: 0, next: null });
  });

  it("lets a sole trader finish the business step without a company", () => {
    const roles = ["operator"] as const;
    expect(step({ roles }, "company").done).toBe(false);
    expect(step({ roles, companyChecked: true }, "company").done).toBe(true);
    expect(step({ roles, noCompanyToCheck: true }, "company").done).toBe(true);
  });

  it("does not tick the profile until country, town and introduction are all filled in", () => {
    const roles = ["operator"] as const;
    expect(step({ roles }, "profile").done).toBe(false);
    expect(step({ roles, country: "United Kingdom", location: "Leeds", bio: "  " }, "profile").done).toBe(false);
    expect(step({ roles, country: "United Kingdom", location: "Leeds", bio: "Two HMOs a year." }, "profile").done).toBe(true);
  });

  it("counts a loan once started, but not one that was withdrawn", () => {
    expect(step({ dealStatuses: ["withdrawn"] }, "loan").done).toBe(false);
    expect(step({ dealStatuses: ["withdrawn", "invited"] }, "loan").done).toBe(true);
  });

  it("counts a listing only once it has gone for checks", () => {
    expect(step({ roles: ["operator"], listingStatuses: ["draft"] }, "listing").done).toBe(false);
    expect(step({ roles: ["operator"], listingStatuses: ["in_review"] }, "listing").done).toBe(true);
  });

  it("points at the first needed step that is not done", () => {
    const p = setupProgress(setupSteps(facts({ roles: ["operator"], twoStepOn: true })));
    expect(p).toMatchObject({ needed: 4, done: 1, left: 3 });
    expect(p.next?.key).toBe("company");
  });

  it("never asks for identity papers, bank statements or bank details", () => {
    const all = setupSteps(facts({ roles: ["investor", "operator", "builder"] })).map((s) => `${s.title} ${s.why} ${s.need}`).join(" ");
    expect(all).not.toMatch(/passport|driving licence|bank statement|proof of funds|account number/i);
    expect(UPLOADS.investor).toMatch(/^Nothing/);
    expect(NOT_ASKED).toHaveLength(3);
  });
});
