import { describe, expect, it } from "vitest";
import { RISK_QUESTIONS } from "./onboarding";
import { parseQuestionnaire } from "./questionnaire";

const right: Record<string, string> = { country: "United Kingdom", experience: "none", category: "unsure", capitalBand: "10-50", ...Object.fromEntries(RISK_QUESTIONS.map((q) => [`risk-${q.key}`, String(q.answer)])) };
const parse = (o: Record<string, string> = {}) => parseQuestionnaire((k) => ({ ...right, ...o })[k] ?? "");

describe("the investor questionnaire", () => {
  it("accepts a full set, with the risks understood", () => {
    expect(parse()).toEqual({ answers: { country: "United Kingdom", experience: "none", category: "unsure", capitalBand: "10-50" }, errors: {}, wrong: [] });
  });
  it("saves nothing until each risk question is answered rightly, and says which to look at again", () => {
    expect(parse({ "risk-capital": "1" })).toMatchObject({ answers: null, wrong: ["capital"], errors: {} });
    expect(parse({ "risk-fscs": "" })).toMatchObject({ answers: null, wrong: [], errors: { "risk-fscs": ["Choose an answer."] } });
  });
  it("refuses answers that are not on the list", () => {
    const { answers, errors } = parse({ category: "vip", capitalBand: "", country: "" });
    expect(answers).toBeNull();
    expect(Object.keys(errors)).toEqual(["country", "category", "capitalBand"]);
  });
});
