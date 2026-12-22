import { Check } from "lucide-react";
import type { DealParty, LoanExtensionRow } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import { PLAN_OPENS_DAYS, ROUTES, STEP_LABELS, dueDates, planLine, planNow, planOpen } from "@/lib/repayment-plan";
import type { ServerSupabase } from "@/lib/supabase/server";
import { ActionForm } from "@/components/action-form";
import { TonePill } from "@/components/deal-ui";
import { ReportForm } from "@/components/report-form";
import { Button, Card, Field, Notice, SectionTitle, cx } from "@/components/ui";
import { answerExtensionAction, askExtensionAction, reportExtensionAction, setRouteAction, tickStepAction } from "../repayment-actions";

const ANSWER: Record<NonNullable<LoanExtensionRow["answer"]>, { tone: "signal" | "rust" | "neutral"; label: string }> = {
  accepted: { tone: "signal", label: "Accepted by the lender" },
  refused: { tone: "rust", label: "Refused by the lender" },
  withdrawn: { tone: "neutral", label: "Withdrawn by the operator" },
};

const NOT_THE_AGREEMENT = "This records what the two of you said. It does not change your loan agreement or what is owed: put any change in writing between you, and get advice if you need it.";

/** How the loan will be repaid, and requests for more time. Both sides see the same. */
export async function Repayment({ supabase, dealId, me }: { supabase: ServerSupabase; dealId: string; me: DealParty }) {
  const [planRes, extRes, loanRes] = await Promise.all([
    supabase.from("repayment_plan_events").select("*").eq("deal_id", dealId).order("id"),
    supabase.from("loan_extensions").select("*").eq("deal_id", dealId).order("asked_at", { ascending: false }),
    supabase.rpc("my_repayments").eq("deal_id", dealId).maybeSingle(),
  ]);
  const loan = loanRes.data;
  const repaid = loan ? loan.outcome !== "outstanding" && loan.outcome !== "overdue" : false;
  const lines = planRes.data ?? [];
  const requests = extRes.data ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const due = dueDates(loan?.terms_match ? loan.due_on : null, requests);
  const plan = planNow(lines);
  const opened = planOpen(due.now, today);
  const canWrite = me === "operator" && !repaid && due.now !== null;
  return (
    <Card>
      <SectionTitle>Repayment</SectionTitle>
      {planRes.error || extRes.error || !loan ? (
        <Notice kind="warn">The repayment plan could not be loaded. Please try again.</Notice>
      ) : (
        <div className="grid gap-5 text-sm">
          <dl className="flex flex-wrap gap-x-10 gap-y-3" data-testid="due-dates">
            <div>
              <dt className="text-ink-500">{due.extended ? "Original due date" : "Due date"}</dt>
              <dd className="mt-0.5 font-semibold text-ink-900">{due.original ? formatDate(due.original) : "You have not both recorded the same terms"}</dd>
            </div>
            {due.extended && (
              <div>
                <dt className="text-ink-500">Later date, accepted here by the lender</dt>
                <dd className="mt-0.5 font-semibold text-ink-900">{formatDate(due.now)}</dd>
              </div>
            )}
          </dl>
          {due.extended && <p className="text-ink-700">The original date stays on this record, and the operator&rsquo;s track record still counts from it. {NOT_THE_AGREEMENT}</p>}

          <section aria-labelledby="plan-heading">
            <h3 id="plan-heading" className="font-semibold text-ink-900">
              How the operator plans to repay
            </h3>
            {plan ? (
              <>
                <p className="mt-1 text-ink-700">
                  <span className="font-semibold text-ink-900">{ROUTES[plan.route].label}</span>. {plan.done} of {plan.steps.length} {plan.steps.length === 1 ? "step" : "steps"} ticked. Self-reported by the operator, not checked by us. A plan is not a promise of repayment.
                </p>
                <ul className="mt-3 grid gap-2" aria-label="Repayment steps">
                  {plan.steps.map((s) => (
                    <li key={s.step} className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
                      <span className={cx("grid h-5 w-5 place-items-center rounded-full ring-1 ring-inset", s.doneAt ? "bg-ink-900 text-white ring-ink-900" : "ring-ink-300")}>
                        {s.doneAt && <Check size={12} aria-hidden="true" />}
                      </span>
                      <span className={s.doneAt ? "font-semibold text-ink-900" : "text-ink-700"}>{STEP_LABELS[s.step]}</span>
                      <span className="text-ink-500">{s.doneAt ? `ticked ${formatDate(s.doneAt)}` : "not yet"}</span>
                      {canWrite && (
                        <ActionForm action={tickStepAction} label={`${s.doneAt ? "Take the tick off" : "Tick"}: ${STEP_LABELS[s.step]}`} className="sm:ml-auto">
                          <input type="hidden" name="dealId" value={dealId} />
                          <input type="hidden" name="step" value={s.step} />
                          <input type="hidden" name="done" value={s.doneAt ? "0" : "1"} />
                          <Button type="submit" variant={s.doneAt ? "ghost" : "secondary"} size="sm">
                            {s.doneAt ? "Take tick off" : "Tick"}
                            <span className="sr-only">: {STEP_LABELS[s.step]}</span>
                          </Button>
                        </ActionForm>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-1 text-ink-700">
                {repaid
                  ? "No plan was written before this loan was confirmed as repaid."
                  : due.now === null
                    ? "This opens once you have both recorded the same terms."
                    : opened
                      ? me === "operator"
                        ? "Tell the lender how you will repay them. They see each step as you tick it."
                        : "The operator has not said how this will be repaid yet. You can ask them in your messages."
                      : `The operator can write this from ${PLAN_OPENS_DAYS} days before the due date. You will both see it.`}
              </p>
            )}
            {canWrite && (plan || opened) && (
              <details className="mt-3" open={!plan}>
                <summary className="cursor-pointer text-ink-700 underline">{plan ? "Change the plan" : "Write the plan"}</summary>
                <ActionForm action={setRouteAction} label="Repayment plan" className="mt-3 max-w-xl">
                  <input type="hidden" name="dealId" value={dealId} />
                  <fieldset>
                    <legend className="font-semibold">How will you repay it?</legend>
                    <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                      {Object.entries(ROUTES).map(([value, r]) => (
                        <label key={value} className="flex items-center gap-2">
                          <input type="radio" name="route" value={value} defaultChecked={plan?.route === value} className="h-4 w-4 accent-ink-900" />
                          {r.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <p className="text-ink-500">Changing the plan starts the steps again. The earlier plan stays in the list below.</p>
                  <div>
                    <Button type="submit" variant="secondary" size="sm">
                      Save plan
                    </Button>
                  </div>
                </ActionForm>
              </details>
            )}
            {lines.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-ink-700 underline">Every change to the plan ({lines.length})</summary>
                <ol className="mt-2 grid gap-1 border-l-2 border-line pl-3" aria-label="Every change to the plan">
                  {[...lines].reverse().map((l) => (
                    <li key={l.id}>
                      {planLine(l)} <span className="text-ink-500">{formatDateTime(l.created_at)}</span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </section>

          {(requests.length > 0 || canWrite) && (
            <section aria-labelledby="extension-heading" className="border-t border-line pt-5">
              <h3 id="extension-heading" className="font-semibold text-ink-900">
                More time
              </h3>
              {requests.length > 0 && (
                <ol className="mt-3 grid gap-5" aria-label="Requests for more time">
                  {requests.map((x) => (
                    <li key={x.id}>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-semibold text-ink-900">
                          From {formatDate(x.was_due_on)} to {formatDate(x.new_due_on)}
                        </span>
                        {x.answer ? <TonePill tone={ANSWER[x.answer].tone}>{ANSWER[x.answer].label}</TonePill> : <TonePill tone="amber">Waiting for the lender</TonePill>}
                      </p>
                      <p className="mt-1 whitespace-pre-line break-words text-ink-700">{x.removed_at ? "Our staff removed this wording." : x.reason}</p>
                      <p className="mt-1 text-ink-500">
                        Asked {formatDateTime(x.asked_at)}
                        {x.answered_at && `, ${x.answer === "withdrawn" ? "withdrawn" : "answered"} ${formatDateTime(x.answered_at)}`}
                      </p>
                      {!x.answer && !repaid && (
                        <ActionForm action={answerExtensionAction} label={me === "investor" ? "Answer the request" : "Withdraw the request"} className="mt-3 max-w-xl">
                          <input type="hidden" name="dealId" value={dealId} />
                          <input type="hidden" name="extensionId" value={x.id} />
                          {me === "investor" ? (
                            <>
                              <p className="text-ink-700">You do not have to accept, and your answer cannot be changed. {NOT_THE_AGREEMENT}</p>
                              <div className="flex flex-wrap gap-2">
                                <Button type="submit" name="answer" value="accept" variant="secondary">
                                  Accept the new date
                                </Button>
                                <Button type="submit" name="answer" value="refuse" variant="secondary">
                                  Refuse
                                </Button>
                              </div>
                            </>
                          ) : (
                            <div>
                              <Button type="submit" name="answer" value="withdraw" variant="secondary" size="sm">
                                Withdraw request
                              </Button>
                            </div>
                          )}
                        </ActionForm>
                      )}
                      {me === "investor" && !x.removed_at && <ReportForm action={reportExtensionAction} hidden={{ dealId, id: x.id }} what="this wording" compact />}
                    </li>
                  ))}
                </ol>
              )}
              {canWrite && !due.waiting && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-ink-700 underline">Ask for more time</summary>
                  <ActionForm action={askExtensionAction} label="Ask for more time" className="mt-3 max-w-xl">
                    <input type="hidden" name="dealId" value={dealId} />
                    <Field label="New date" name="newDue" type="date" />
                    <Field label="Why you need it" name="extensionReason" as="textarea" rows={3} hint="At least 20 characters. The lender reads this. Leave out names, addresses and bank details." />
                    <p className="text-ink-500">The request, the lender&rsquo;s answer and the original date all stay on the record, and your track record still counts from the original date. {NOT_THE_AGREEMENT}</p>
                    <div>
                      <Button type="submit" variant="secondary">
                        Send request
                      </Button>
                    </div>
                  </ActionForm>
                </details>
              )}
            </section>
          )}
        </div>
      )}
    </Card>
  );
}
