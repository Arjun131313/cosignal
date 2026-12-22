import type { CompanyOfficerRow, CompanyRow } from "@/lib/database.types";
import { formatAddress } from "@/lib/companies-house/map";
import { isActiveDirector } from "@/lib/companies-house/match";
import { formatDate, formatDateTime, humaniseStatus } from "@/lib/format";
import { Card, ScopedBadge, SectionTitle, cx } from "./ui";

function Fact({ label, value, tone }: { label: string; value: string; tone?: "bad" }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-xs font-medium text-ink-500">{label}</dt>
      <dd className={cx("text-sm", tone === "bad" ? "font-medium text-rust-700" : "text-ink-900")}>{value}</dd>
    </div>
  );
}

export function sourceLabel(source: CompanyRow["source"]) {
  return source === "companies_house" ? "Companies House Public Data API" : "fictional test data (not Companies House)";
}

export function CompanyResult({ company, officers }: { company: CompanyRow; officers: CompanyOfficerRow[] }) {
  const active = company.status === "active";
  const match = officers.find((o) => o.matches_owner);
  const current = officers.filter((o) => !o.resigned_on);
  const past = officers.filter((o) => o.resigned_on);
  return (
    <div className="grid gap-4" data-testid="company-result">
      <ScopedBadge
        ok={active ? true : "warn"}
        title={`Company record read: ${company.name} (${company.company_number})`}
        detail={
          <>
            Status <strong>{humaniseStatus(company.status)}</strong>. Read from {sourceLabel(company.source)} on {formatDateTime(company.checked_at)}: profile,
            officers, insolvency and charges.
          </>
        }
        limit="Not an audit of the business, a credit check or a recommendation. Public records can be out of date or incomplete."
      />
      <ScopedBadge
        ok={match ? "warn" : false}
        title={match ? "Possible match, to be reviewed by staff" : "No active director matched your name"}
        detail={
          match ? (
            <>Your profile name looks like active {match.officer_role.replace(/-/g, " ")} &ldquo;{match.name}&rdquo;. Staff look at this when you send a listing for checks. To show you run the company, use the letter above.</>
          ) : (
            <>We compared your profile name with the active directors listed. If your profile name is wrong, correct it and run the check again.</>
          )
        }
        limit="Name matching is approximate and does not prove identity or authority to act for the company."
      />
      <Card>
        <SectionTitle>What the record says</SectionTitle>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label="Incorporated" value={formatDate(company.incorporated_on)} />
          <Fact label="Registered office" value={formatAddress(company.registered_address)} />
          <Fact label="Insolvency history" value={company.has_insolvency_history ? "Yes, recorded" : "None recorded"} tone={company.has_insolvency_history ? "bad" : undefined} />
          <Fact label="Charges registered" value={company.has_charges ? "Yes" : "None registered"} />
          <Fact label="Accounts" value={company.accounts_overdue ? "Overdue" : "Not overdue"} tone={company.accounts_overdue ? "bad" : undefined} />
          <Fact label="Last accounts made up to" value={formatDate(company.last_accounts_made_up_to)} />
          <Fact label="SIC codes" value={company.sic_codes?.length ? company.sic_codes.join(", ") : "None recorded"} />
        </dl>
      </Card>
      <Card>
        <SectionTitle>Officers ({current.length} current, {past.length} resigned)</SectionTitle>
        <ul className="grid gap-2 text-sm">
          {[...current, ...past].map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-paper px-3 py-2">
              <span>
                <span className="font-medium">{o.name}</span> <span className="text-ink-500">({o.officer_role.replace(/-/g, " ")})</span>
              </span>
              <span className="text-xs text-ink-500">
                Appointed {formatDate(o.appointed_on)}
                {o.resigned_on ? `, resigned ${formatDate(o.resigned_on)}` : isActiveDirector(o) ? ", active" : ""}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
