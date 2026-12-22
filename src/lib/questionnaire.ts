import type { InvestorCapitalBand, InvestorCategory, InvestorExperience } from "./database.types";
import { CAPITAL_BANDS, INVESTOR_CATEGORIES, RISK_QUESTIONS, riskMistakes, type RiskAnswers } from "./onboarding";
import type { FieldErrors } from "./validation";

/** The real sign-up questions for investors. The questions and their right answers are the demonstration's own, so the two always agree. */

export const EXPERIENCE: readonly { key: InvestorExperience; label: string }[] = [
  { key: "none", label: "No, this would be my first time" },
  { key: "some", label: "Once or twice" },
  { key: "regular", label: "Regularly" },
];

export type Questionnaire = { country: string; experience: InvestorExperience; category: InvestorCategory; capitalBand: InvestorCapitalBand };

export function parseQuestionnaire(get: (name: string) => string): { answers: Questionnaire | null; errors: FieldErrors; wrong: string[] } {
  const errors: FieldErrors = {};
  const choice = <T extends string>(name: string, options: readonly { key: T }[], ask: string): T => {
    const v = get(name);
    if (!options.some((o) => o.key === v)) errors[name] = [ask];
    return v as T;
  };
  const country = get("country").trim();
  if (country.length < 2) errors.country = ["Enter the country you live in."];
  else if (country.length > 56) errors.country = ["Use 56 characters or fewer."];
  const answers = {
    country,
    experience: choice("experience", EXPERIENCE, "Say whether you have lent before."),
    category: choice("category", INVESTOR_CATEGORIES, "Choose one. “Not sure yet” is fine."),
    capitalBand: choice("capitalBand", CAPITAL_BANDS, "Choose a range."),
  };
  const risk: RiskAnswers = {};
  for (const q of RISK_QUESTIONS) {
    const v = get(`risk-${q.key}`);
    if (/^[01]$/.test(v)) risk[q.key] = Number(v);
    else errors[`risk-${q.key}`] = ["Choose an answer."];
  }
  const wrong = riskMistakes(risk).filter((k) => !errors[`risk-${k}`]);
  return { answers: Object.keys(errors).length || wrong.length ? null : answers, errors, wrong };
}
