import { z } from "zod";
import type { BusinessType } from "./database.types";
import { formatDate } from "./format";

/** What kind of business an operator runs. Self-reported; only a company or LLP has a public record we can read. */
export const BUSINESS_TYPES = [
  { key: "limited_company", label: "Limited company or LLP", hint: "Registered at Companies House." },
  { key: "partnership", label: "Partnership", hint: "Two or more people in business together, not an LLP or a limited partnership." },
  { key: "sole_trader", label: "Sole trader", hint: "You run the business yourself, without a company." },
] as const satisfies readonly { key: BusinessType; label: string; hint: string }[];

export const businessLabel = (t: BusinessType) => BUSINESS_TYPES.find((b) => b.key === t)!.label;

export const businessSchema = z.object({
  type: z.enum(["partnership", "sole_trader"], { error: "Choose what kind of business you run." }),
  tradingName: z.string().trim().min(2, "Enter the name you trade under. It can be your own name.").max(120, "Use 120 characters or fewer."),
  address: z.string().trim().min(10, "Enter your full business address, with the postcode.").max(300, "Use 300 characters or fewer."),
  tradingSince: z
    .string()
    .trim()
    .regex(/^\d{4}$/, "Enter a year, for example 2016.")
    .transform(Number)
    .refine((y) => y >= 1900 && y <= new Date().getFullYear(), "Enter a year from 1900 to this year."),
});

/** The words on a profile for a business with no company record. Null for a company, which has its own check. */
export function businessStatement(b: { business_type: BusinessType | null; trading_name: string | null; trading_since: number | null; business_saved_at?: string | null }) {
  if (!b.business_type || b.business_type === "limited_company") return null;
  const sole = b.business_type === "sole_trader";
  return {
    title: `${sole ? "Sole trader" : "Partnership"}${b.trading_name ? `: ${b.trading_name}` : ""}`,
    detail: `${b.trading_since ? `Says they have traded since ${b.trading_since}. ` : ""}${
      sole ? "A sole trader is one person, not a company" : "An ordinary partnership is not registered as a company"
    }, so there is no Companies House record to check.`,
    limit: `Self-reported by the operator${b.business_saved_at ? `, last saved ${formatDate(b.business_saved_at)}` : ""}. We have not checked this business or looked for bankruptcy or court records. This is not a credit check or a recommendation.`,
  };
}
