import { changeLine } from "@/lib/company-watch";
import type { DealParty } from "@/lib/database.types";
import { formatDate, formatDateTime, humaniseStatus } from "@/lib/format";
import { otherParty } from "@/lib/milestones";
import { SECURITY_KINDS, SECURITY_LABELS, describeSecurity, registerFinding, securityNow } from "@/lib/security";
import type { ServerSupabase } from "@/lib/supabase/server";
import { ActionForm } from "@/components/action-form";
import { sourceLabel } from "@/components/company-result";
import { TonePill } from "@/components/deal-ui";
import { Button, Card, Field, Notice, SectionTitle } from "@/components/ui";
import { recordSecurityAction } from "../security-actions";

const FINDING = {
  found: { tone: "neutral", label: "A charge near that date found" },
  missing: { tone: "amber", label: "No charge near that date found" },
  waiting: { tone: "neutral", label: "Nothing to show yet" },
} as const;

/** What each side says secures the loan, and what the operator's public company record shows. Both sides see the same. */
export async function Security({ supabase, dealId, me, theirName }: { supabase: ServerSupabase; dealId: string; me: DealParty; theirName: string }) {
  const [rowsRes, recordRes, changesRes] = await Promise.all([
    supabase.from("loan_security").select("*").eq("deal_id", dealId).order("id"),
    supabase.rpc("loan_company_record", { p_deal_id: dealId }),
    supabase.rpc("loan_company_changes", { p_deal_id: dealId }),
  ]);
  const them = otherParty(me);
  const rows = rowsRes.data ?? [];
  const now = securityNow(rows);
  const mine = now[me];
  const records = recordRes.data ?? [];
  const changes = changesRes.data ?? [];
  const expectsCharge = [now.operator, now.investor].some((s) => s?.kinds.some((k) => k === "first_charge" || k === "second_charge" || k === "debenture"));
  return (
    <Card>
      <SectionTitle aside={now.same === null ? undefined : now.same ? <TonePill tone="signal">Both recorded the same</TonePill> : <TonePill tone="rust">Records differ</TonePill>}>What secures this loan</SectionTitle>
      {rowsRes.error || recordRes.error || changesRes.error ? (
        <Notice kind="warn">This could not be loaded. Please try again.</Notice>
      ) : (
        <div className="grid gap-5 text-sm">
          <div>
            <dl className="grid gap-3 sm:grid-cols-2" data-testid="security-records">
              {([me, them] as const).map((party) => (
                <div key={party} className="rounded-lg border border-line bg-paper p-4">
                  <dt className="text-[0.8125rem] font-semibold text-ink-500">{party === me ? "Your record" : `${theirName}'s record`}</dt>
                  <dd className="mt-1 text-ink-900">{now[party] ? describeSecurity(now[party]) : "Not recorded yet"}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-ink-500">This is what each of you says. We do not see or check the documents, or whether the security would cover the loan.</p>
            <details className="mt-3">
              <summary className="cursor-pointer text-ink-700 underline">{mine ? "Change your record" : "Record what secures it"}</summary>
              <ActionForm action={recordSecurityAction} label="What secures this loan" className="mt-3 max-w-xl">
                <input type="hidden" name="dealId" value={dealId} />
                <fieldset>
                  <legend className="font-semibold">Choose everything you hold or gave</legend>
                  <div className="mt-2 grid gap-2">
                    {SECURITY_KINDS.map((k) => (
                      <label key={k} className="flex items-start gap-2">
                        <input type="checkbox" name="kinds" value={k} defaultChecked={mine?.kinds.includes(k)} className="mt-0.5 h-4 w-4 accent-ink-900" />
                        <span>
                          {SECURITY_LABELS[k].label} <span className="text-ink-500">{SECURITY_LABELS[k].help}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Field label="Date the charge or debenture was signed" name="chargeOn" type="date" defaultValue={mine?.charge_on ?? undefined} hint="Leave empty if there is no charge or debenture." />
                <p className="text-ink-500">Earlier versions stay in the list below.</p>
                <div>
                  <Button type="submit" variant="secondary" size="sm">
                    Save
                  </Button>
                </div>
              </ActionForm>
            </details>
            {rows.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-ink-700 underline">Every version ({rows.length})</summary>
                <ol className="mt-2 grid gap-1 border-l-2 border-line pl-3" aria-label="Every version of what secures this loan">
                  {[...rows].reverse().map((r) => (
                    <li key={r.id}>
                      {r.party === me ? "You" : theirName}: {describeSecurity(r)} <span className="text-ink-500">{formatDateTime(r.created_at)}</span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </div>

          <section aria-labelledby="register-heading" className="border-t border-line pt-5" data-testid="company-record">
            <h3 id="register-heading" className="font-semibold text-ink-900">
              {me === "operator" ? "Your" : "The operator's"} company on the public register
            </h3>
            {records.length === 0 && (
              <p className="mt-1 text-ink-700">{me === "operator" ? "You have" : "The operator has"} no company linked here, so there is nothing for us to look up. If a company borrowed the money, you can look it up free on the Companies House website.</p>
            )}
            {records.map((r) => {
              const finding = registerFinding(r);
              const found = expectsCharge && finding.tone === "found";
              return (
                <div key={r.company_number} className="mt-2 grid gap-2 text-ink-700">
                  <p>
                    <span className="font-semibold text-ink-900">
                      {r.company_name} ({r.company_number})
                    </span>
                    . Status: {humaniseStatus(r.status).toLowerCase()}. Insolvency history: {r.insolvency ? "yes, recorded" : "none recorded"}. Accounts: {r.accounts_overdue ? "overdue" : "not overdue"}. Read from {sourceLabel(r.source)} on {formatDateTime(r.checked_at)}.
                  </p>
                  {expectsCharge && (
                    <p>
                      <TonePill tone={FINDING[finding.tone].tone}>{FINDING[finding.tone].label}</TonePill> <span className="ml-1">{finding.text}</span>
                    </p>
                  )}
                  {r.charges_read && (
                    <p>
                      We found {r.other_outstanding || "no"} {found ? "other " : ""}outstanding {r.other_outstanding === 1 ? "charge" : "charges"} on this company&rsquo;s record.
                    </p>
                  )}
                </div>
              );
            })}
            {changes.length > 0 && (
              <>
                <p className="mt-3 font-semibold text-ink-900">What has changed</p>
                <ul className="mt-1 grid gap-1" aria-label="Changes to the company record">
                  {changes.map((c, i) => (
                    <li key={i}>
                      {changeLine(c)}.{" "}
                      <span className="text-ink-500">
                        Company {c.company_number}, noticed {formatDate(c.noticed_at)}
                        {c.source === "fixture" ? ", test data" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {records.length > 0 && (
              <p className="mt-3 text-ink-500">
                {records[0].watching
                  ? "Until this loan is confirmed as repaid, we aim to read this record regularly and tell the investor about changes we notice. We can miss some, and it can be out of date."
                  : "We read this record only when the operator runs their company check, so it can be out of date."}{" "}
                We look only at companies the operator has linked. If someone else is the borrower, look them up yourself. This is not a check on the security or a credit check. Security does not mean a loan will be repaid, so get independent legal advice.
              </p>
            )}
          </section>
        </div>
      )}
    </Card>
  );
}
