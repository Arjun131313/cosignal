import type { ReactNode } from "react";
import type { ListingFields } from "@/lib/database.types";
import { formatPounds } from "@/lib/format";
import { rowToDraft } from "@/lib/listings";
import { percent } from "@/lib/marketplace/filters";
import { draftDownside, draftTotalCost } from "@/lib/marketplace/listing-draft";
import { Card, SectionTitle } from "./ui";

/** Every figure of a real listing, all marked self-reported, with the same downside table the demonstration uses. */
export function ListingFacts({ listing }: { listing: ListingFields & { funding_sought: number } }) {
  const d = rowToDraft(listing);
  const down = draftDownside(d);
  const cost = draftTotalCost(d);
  const rows: [string, ReactNode][] = [
    ["Strategy", d.strategy || "Not chosen"],
    ["Property type", d.propertyType || "Not chosen"],
    ["Stage", d.stage],
    ["Area", [d.town, d.region].filter(Boolean).join(", ") || "Not given"],
    ["Purchase price", formatPounds(d.purchasePrice)],
    ["Works budget", formatPounds(d.refurbBudget)],
    ["Fees, finance and contingency", formatPounds(d.otherCosts)],
    ["Expected finished value", formatPounds(d.gdv)],
    ["Operator's own money", `${formatPounds(d.operatorContribution)}${cost ? ` (${percent(d.operatorContribution / cost)} of cost)` : ""}`],
    ["Existing borrowing", formatPounds(d.existingBorrowing)],
    ["Funding sought", <strong key="f">{formatPounds(listing.funding_sought)}</strong>],
    ["Smallest loan considered", formatPounds(d.minimumParticipation)],
    ["Loan length", `${d.durationMonths} months`],
    ["Security offered", d.security],
    ["How investors are repaid", d.exitRoute === "Refinance" ? `Refinance at ${percent(d.refinanceLtv)} of the finished value` : "Sale of the finished property"],
  ];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.3fr_1fr]">
      <Card>
        <SectionTitle aside={<span className="text-xs text-ink-500">Self-reported by the operator</span>}>The project</SectionTitle>
        {d.summary && <p className="mb-4 whitespace-pre-line break-words text-ink-700">{d.summary}</p>}
        <dl className="divide-y divide-line text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2">
              <dt className="text-ink-500">{k}</dt>
              <dd className="num text-right text-ink-900">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      {down && (
        <Card>
          <SectionTitle>If the finished value falls</SectionTitle>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-500">
              <tr>
                <th className="py-1 font-medium">Fall</th>
                <th className="py-1 text-right font-medium">Left after repaying principal</th>
              </tr>
            </thead>
            <tbody>
              {down.rows.map((r) => (
                <tr key={r.fall} className="border-t border-line">
                  <td className="py-1.5">{r.fall === 0 ? "As planned" : `−${percent(r.fall)}`}</td>
                  <td className={r.surplus < 0 ? "num py-1.5 text-right font-semibold text-rust-700" : "num py-1.5 text-right"}>
                    {r.surplus < 0 ? `−${formatPounds(-r.surplus)}` : `+${formatPounds(r.surplus)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-ink-500">Worked out from the operator&apos;s own figures. Principal only: interest, fees and delays are left out. Not a forecast.</p>
          <p className="mt-2 text-xs text-ink-500">
            Capital at risk: you could lose some or all of the money you lend. Terms are agreed privately and never guaranteed. Get independent legal and financial advice.
          </p>
        </Card>
      )}
    </div>
  );
}
