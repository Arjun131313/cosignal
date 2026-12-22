"use client";

import { useState } from "react";
import { ChevronDown, Inbox, ScrollText, Users } from "lucide-react";
import { ExplainButton } from "@/components/explain-button";
import { Kpi, KpiStrip, Panel } from "@/components/market/dashboard";
import { DashboardShell } from "@/components/market/dashboard-shell";
import { Tag } from "@/components/market/primitives";
import { cx } from "@/components/ui";
import { useDash, today } from "@/components/dashboards/store";
import { useListings } from "@/components/market/listing-store";
import { formatDate } from "@/lib/format";
import {
  ACCOUNTS,
  KIND_LABELS,
  OUTCOMES,
  SEEDED_CASES,
  accountRecord,
  caseClosed,
  confirmSuspension,
  decide,
  decisionsFor,
  liveCases,
  proposeSuspension,
  queueStats,
  reasonProblem,
  reinstate,
  secondReviewProblem,
  type AdminCase,
  type CaseKind,
  type Staff,
} from "@/lib/admin";
import { resetAdmin, setAdmin, useAdmin } from "./store";

/** Case ages are worked out against the demonstration's own date, so the page reads the same for everyone. */
const AS_AT = "2026-12-19";

const FIELD = "mt-1 w-full max-w-[65ch] rounded-lg border border-line p-3 text-sm";

function useCases(): AdminCase[] {
  const dash = useDash();
  const listings = useListings();
  const disputes = Object.entries(dash.investorKeys)
    .filter(([, v]) => v.state === "disputed")
    .map(([k, v]) => {
      const [loanId, ...rest] = k.split(":");
      return { loanId, label: rest.join(":"), reason: v.reason, at: v.at };
    });
  const submitted = listings.submitted.map((l) => ({ ref: l.ref, title: l.draft.title, submittedOn: l.submittedOn }));
  return [...liveCases({ disputes, listings: submitted }), ...SEEDED_CASES];
}

export function AdminConsole() {
  const s = useAdmin();
  const cases = useCases();
  const [filter, setFilter] = useState<CaseKind | "all">("all");
  const stats = queueStats(s, cases, AS_AT);
  const shown = cases.filter((c) => filter === "all" || c.kind === filter).sort((a, b) => Number(caseClosed(s, a)) - Number(caseClosed(s, b)));

  return (
    <DashboardShell
      title="Staff console, simulated"
      note="Every case is fictional and nothing leaves your browser."
      label="Staff console"
      who={
        <fieldset className="lg:mt-1">
          <legend className="mb-2 text-xs text-ink-600">Acting as</legend>
          <div className="flex gap-1 rounded-lg bg-paper-2 p-1">
            {(["Reviewer A", "Reviewer B"] as Staff[]).map((who) => (
              <button
                key={who}
                type="button"
                aria-pressed={s.staff === who}
                onClick={() => setAdmin((st) => ({ ...st, staff: who }))}
                className={cx(
                  "h-8 flex-1 whitespace-nowrap rounded-md px-2 text-sm font-semibold transition-colors",
                  s.staff === who ? "bg-white text-ink-900 shadow-[var(--shadow-card)]" : "text-ink-700 hover:text-ink-900",
                )}
              >
                {who}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-600">Two fictional staff members, so you can see the second-reviewer rule for suspensions.</p>
        </fieldset>
      }
      footer={
        <>
          <p className="mb-4 max-w-[68ch] text-sm text-ink-600">
            On the real service, staff use two-step sign-in and every action is written to a permanent audit log. Staff see a private message only if a member
            reports it, and never open an investor&rsquo;s identity or funds documents.
          </p>
          <ResetAdmin />
        </>
      }
      views={[
        {
          id: "queue",
          label: "Review queue",
          icon: <Inbox size={16} />,
          count: stats.open,
          holds: ["overview"],
          content: (
            <>
              <KpiStrip label="Queue overview">
                <Kpi label="Open cases" value={String(stats.open)} note={`${stats.closed} closed`} tone={stats.open ? "warn" : undefined} />
                <Kpi label="Oldest open case" value={`${stats.oldest} days`} note={`as at ${formatDate(AS_AT)}`} />
                <Kpi
                  label="Complaints not acknowledged"
                  value={String(stats.unacknowledged)}
                  note="demonstration target, not a service commitment"
                  tone={stats.unacknowledged ? "warn" : undefined}
                />
                <Kpi label="Suspended accounts" value={String(stats.suspended)} note="each confirmed by two staff" />
              </KpiStrip>
              <Panel id="queue" title="Review queue" sub="Every decision needs a written reason. Decisions are kept permanently and cannot be edited.">
                <div role="group" aria-label="Filter the queue" className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
                  {([["all", "All"], ...Object.entries(KIND_LABELS)] as [CaseKind | "all", string][]).map(([k, label]) => {
                    const n = k === "all" ? stats.open : stats.byKind.find((b) => b.kind === k)!.open;
                    return (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={filter === k}
                        onClick={() => setFilter(k)}
                        className={cx(
                          "h-9 shrink-0 rounded-lg px-3 text-sm ring-1 ring-inset",
                          filter === k ? "bg-ink-900 font-semibold text-white ring-ink-900" : "bg-white text-ink-800 ring-ink-200 hover:ring-ink-400",
                        )}
                      >
                        {label} <span className="num">({n})</span>
                      </button>
                    );
                  })}
                </div>
                <ul className="divide-y divide-line border-t border-line">
                  {shown.map((c, i) => (
                    <CaseCard key={c.id} c={c} startOpen={i === 0} />
                  ))}
                </ul>
              </Panel>
            </>
          ),
        },
        {
          id: "accounts",
          label: "Accounts",
          icon: <Users size={16} />,
          content: (
            <>
              <Panel
                id="accounts"
                title="Accounts"
                sub="Suspending hides an account's listings from the marketplace. Its history stays visible. One staff member proposes; a different one must confirm."
              >
                <ul className="space-y-4">
                  {ACCOUNTS.map((a) => (
                    <AccountRow key={a.id} id={a.id} />
                  ))}
                </ul>
              </Panel>
            </>
          ),
        },
        {
          id: "audit",
          label: "Audit log",
          icon: <ScrollText size={16} />,
          count: s.audit.length,
          holds: ["analytics"],
          content: (
            <>
              <Panel id="audit" title="Audit log" sub="Every staff action, newest first. Entries are added, never edited or removed.">
                {s.audit.length === 0 ? (
                  <p className="text-sm text-ink-700">No staff actions yet. Decide a case in the review queue and it appears here.</p>
                ) : (
                  <ol className="space-y-2 text-sm" data-testid="audit-log">
                    {[...s.audit].reverse().map((a, i) => (
                      <li key={i} className="border-b border-line/70 pb-2 last:border-b-0">
                        <p className="flex flex-wrap justify-between gap-2">
                          <span className="font-medium text-ink-900">
                            {a.action}: {a.target}
                          </span>
                          <span className="text-xs text-ink-500">
                            {a.by}, {formatDate(a.at)}
                          </span>
                        </p>
                        <p className="text-ink-700">{a.reason}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </Panel>
              <Panel id="analytics" title="Queue by type" sub="Open and closed cases in this demonstration.">
                <div className="relative overflow-x-auto" role="region" aria-label="Cases by type" tabIndex={0}>
                  <table className="w-full min-w-[28rem] text-sm">
                    <caption className="sr-only">Cases by type</caption>
                    <thead className="text-left text-xs text-ink-500">
                      <tr className="border-b border-line">
                        <th className="py-2 pr-3 font-medium">Type</th>
                        <th className="py-2 pr-3 text-right font-medium">Open</th>
                        <th className="py-2 text-right font-medium">Closed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.byKind.map((b) => (
                        <tr key={b.kind} className="border-b border-line/70 last:border-b-0">
                          <th scope="row" className="py-2 pr-3 text-left font-normal text-ink-800">
                            {b.label}
                          </th>
                          <td className="num py-2 pr-3 text-right">{b.open}</td>
                          <td className="num py-2 text-right">{b.closed}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </>
          ),
        },
      ]}
    />
  );
}

function CaseCard({ c, startOpen }: { c: AdminCase; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const s = useAdmin();
  const closed = caseClosed(s, c);
  const history = decisionsFor(s, c.id);
  const outcomes = OUTCOMES[c.kind].filter((o) => !(c.kind === "complaint" && o.key === "acknowledged" && history.some((d) => d.outcome === "acknowledged")));
  const [outcome, setOutcome] = useState("");
  const [reason, setReason] = useState("");
  const label = (key: string) => OUTCOMES[c.kind].find((o) => o.key === key)?.label ?? key;

  return (
    <li data-testid={`case-${c.id}`}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-4 rounded-lg py-3.5 text-left transition-colors hover:bg-paper"
        >
          <span className="min-w-0 flex-1">
            <span className={cx("block font-medium", closed ? "text-ink-600" : "text-ink-900")}>{c.subject}</span>
            <span className="block text-xs text-ink-600">
              {c.id}, {KIND_LABELS[c.kind].toLowerCase()}, opened {formatDate(c.opened)}
            </span>
          </span>
          <Tag tone={closed ? "plain" : "warn"}>{closed ? "Closed" : history.length ? "In progress" : "Open"}</Tag>
          <ChevronDown size={16} aria-hidden="true" className={cx("mr-1 shrink-0 text-ink-500 transition-transform", open && "rotate-180")} />
        </button>
      </h3>
      <div hidden={!open} className="pb-6">
        <p className="mt-1 text-sm text-ink-700">{c.summary}</p>
        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-ink-700">
          {c.evidence.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>

        {history.length > 0 && (
          <ol className="mt-3 space-y-1 border-l-2 border-ink-200 pl-3 text-sm">
            {history.map((d, i) => (
              <li key={i}>
                <span className="font-medium text-ink-900">{label(d.outcome)}</span>{" "}
                <span className="text-xs text-ink-500">
                  {d.by}, {formatDate(d.at)}
                </span>
                <span className="block text-ink-700">{d.reason}</span>
              </li>
            ))}
          </ol>
        )}

        {!closed && (
          <div className="mt-4 space-y-3">
            <fieldset>
              <legend className="text-sm font-medium text-ink-900">{c.kind === "dispute" ? "Action" : "Decision"}</legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {outcomes.map((o) => (
                  <label
                    key={o.key}
                    className={cx(
                      "flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ring-1 ring-inset",
                      outcome === o.key ? "bg-ink-900 text-white ring-ink-900" : "ring-ink-200 hover:ring-ink-400",
                    )}
                  >
                    <input
                      type="radio"
                      name={`outcome-${c.id}`}
                      value={o.key}
                      checked={outcome === o.key}
                      onChange={() => setOutcome(o.key)}
                      className="sr-only"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor={`reason-${c.id}`} className="block text-sm font-medium text-ink-900">
                Reason
              </label>
              <textarea id={`reason-${c.id}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className={FIELD} />
            </div>
            <ExplainButton
              missing={!outcome ? (c.kind === "dispute" ? "Choose an action first." : "Choose a decision first.") : reasonProblem(reason)}
              onClick={() => {
                setAdmin((st) => decide(st, c, outcome, reason, today()));
                setOutcome("");
                setReason("");
              }}
            >
              {c.kind === "dispute" ? "Record this" : "Record the decision"}
            </ExplainButton>
          </div>
        )}
      </div>
    </li>
  );
}

function AccountRow({ id }: { id: string }) {
  const s = useAdmin();
  const a = ACCOUNTS.find((x) => x.id === id)!;
  const rec = accountRecord(s, id);
  const [reason, setReason] = useState("");
  return (
    <li className="rounded-lg border border-line p-4" data-testid={`account-${id}`}>
      <p className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <span className="font-semibold text-ink-900">{a.name}</span>{" "}
          <span className="text-xs text-ink-500">
            {a.side}, {a.id}, joined {formatDate(a.joined)}
          </span>
        </span>
        <Tag tone={rec.state === "suspended" ? "bad" : rec.state === "proposed" ? "warn" : "plain"}>
          {rec.state === "suspended" ? "Suspended" : rec.state === "proposed" ? `Suspension proposed by ${rec.proposedBy}` : "Active"}
        </Tag>
      </p>
      {rec.reason && rec.state !== "active" && <p className="mt-1 text-sm text-ink-700">Reason: {rec.reason}</p>}

      {rec.state === "proposed" && (
        <div className="mt-3">
          <ExplainButton missing={secondReviewProblem(s, id)} onClick={() => setAdmin((st) => confirmSuspension(st, id, today()))}>
            Confirm the suspension
          </ExplainButton>
        </div>
      )}

      <div className="mt-3 space-y-2">
        <label htmlFor={`acc-${id}`} className="block text-sm font-medium text-ink-900">
          {rec.state === "active" ? "Reason to suspend" : rec.state === "proposed" ? "Reason to withdraw" : "Reason to reinstate"}
        </label>
        <textarea id={`acc-${id}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className={FIELD} />
        <ExplainButton
          variant="secondary"
          missing={reasonProblem(reason)}
          onClick={() => {
            setAdmin((st) => (rec.state === "active" ? proposeSuspension(st, id, reason, today()) : reinstate(st, id, reason, today())));
            setReason("");
          }}
        >
          {rec.state === "active" ? "Propose a suspension" : rec.state === "proposed" ? "Withdraw the proposal" : "Reinstate the account"}
        </ExplainButton>
      </div>
    </li>
  );
}

function ResetAdmin() {
  const [done, setDone] = useState(false);
  return (
    <p className="text-xs text-ink-500">
      This console is a simulation kept in this browser only.{" "}
      <button
        type="button"
        className="underline underline-offset-2 hover:text-ink-900"
        onClick={() => {
          resetAdmin();
          setDone(true);
        }}
      >
        Start the console again
      </button>
      {done && <span role="status"> Done.</span>} On the real service the audit log can never be cleared.
    </p>
  );
}
