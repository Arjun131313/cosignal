"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Building2, MapPin } from "lucide-react";
import { DISCOVERY_OPERATORS, EXAMPLE_RAISE, operatorBySlug, repaidOnTimeLabel, type DiscoveryOperator } from "@/lib/discovery-demo";
import { formatDate } from "@/lib/format";
import { Card, SectionTitle, cx } from "./ui";

type Side = "lender" | "operator";

const RISK = "Past repayments do not mean future loans will be repaid. You can lose some or all of the money you lend.";

/**
 * A preview of discovery with fictional data. Nothing here is live: no request
 * leaves the browser, and no listing shows a rate or a return.
 */
export function DiscoveryPreview() {
  const groupId = useId();
  const [side, setSide] = useState<Side>("lender");
  return (
    <div className="grid gap-6">
      <fieldset>
        <legend className="mb-1 text-xs font-semibold text-ink-700">See it as</legend>
        <div className="inline-flex rounded-md bg-ink-100 p-0.5">
          {(["lender", "operator"] as Side[]).map((s) => (
            <label
              key={s}
              className={cx(
                "cursor-pointer rounded-[5px] px-3 py-1.5 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sky-700",
                side === s ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-900",
              )}
            >
              <input type="radio" name={`${groupId}-side`} value={s} checked={side === s} onChange={() => setSide(s)} className="sr-only" />
              {s === "lender" ? "A lender" : "An operator"}
            </label>
          ))}
        </div>
      </fieldset>
      {side === "lender" ? <LenderView /> : <OperatorView />}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="num font-semibold text-ink-900">{value}</dd>
    </div>
  );
}

function OperatorCard({ o }: { o: DiscoveryOperator }) {
  const [asked, setAsked] = useState(false);
  return (
    <li>
      <Card className="grid h-full content-start gap-4">
        <div>
          <h3 className="flex items-center gap-2 font-semibold text-ink-900">
            <Building2 size={16} aria-hidden="true" className="text-ink-400" />
            {o.name}
          </h3>
          <p className="mt-1 text-sm text-ink-700">{o.focus}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
            <MapPin size={12} aria-hidden="true" />
            {o.region}, member since {formatDate(o.memberSince)}, company {o.companyNumber}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3">
          <Figure label="Loans recorded" value={String(o.loansRecorded)} />
          <Figure label="Confirmed by both" value={String(o.confirmedByBoth)} />
          <Figure label="Repaid on time, confirmed" value={repaidOnTimeLabel(o)} />
          <Figure label="Delays reported" value={String(o.delaysReported)} />
          {o.openDisputes > 0 && <Figure label="Open disputes" value={String(o.openDisputes)} />}
        </dl>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => setAsked(true)}
            disabled={asked}
            className="rounded-md border border-ink-200 bg-white px-3 py-1.5 text-sm font-semibold text-ink-900 hover:border-ink-300 disabled:opacity-60"
          >
            {asked ? "Introduction asked for (preview only)" : "Ask for an introduction (preview only)"}
          </button>
          {o.profileHref && (
            <Link href={o.profileHref} className="text-sm font-semibold text-ink-900 underline underline-offset-2">
              See the full track record
            </Link>
          )}
        </div>
        <AnimatePresence>
          {asked && (
            <motion.p
              role="status"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-md bg-ink-100 p-3 text-sm text-ink-700"
            >
              In the live service, {o.name} would see that a member asked to be introduced, and could reply by private message. Nothing is
              arranged, paid or promised here. This preview sends nothing.
            </motion.p>
          )}
        </AnimatePresence>
      </Card>
    </li>
  );
}

function LenderView() {
  return (
    <section aria-labelledby="browse-title" className="grid gap-4">
      <div>
        <h2 id="browse-title" className="font-display text-[1.6rem] leading-tight">
          Browse operators by their record
        </h2>
        <p className="mt-2 max-w-2xl text-ink-700">
          Operators would be listed by what their lenders have confirmed, not by what they promise. No rates, returns or rankings are shown.
          {" "}
          {RISK}
        </p>
      </div>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {DISCOVERY_OPERATORS.map((o) => (
          <OperatorCard key={o.slug} o={o} />
        ))}
      </ul>
    </section>
  );
}

function OperatorView() {
  const op = operatorBySlug(EXAMPLE_RAISE.operatorSlug)!;
  const r = EXAMPLE_RAISE;
  return (
    <section aria-labelledby="raise-title" className="grid gap-4 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
      <Card>
        <SectionTitle>
          <span id="raise-title">Fictional example, not a real raise</span>
        </SectionTitle>
        <p className="text-sm text-ink-700">
          In the live service an operator could describe a project and the amount and term it is looking for, shown next to its confirmed
          record. Any rate is agreed privately and never shown.
        </p>
        <dl className="mt-4 grid gap-3 rounded-md border border-line p-4 sm:grid-cols-2">
          <Figure label="Project" value={r.project} />
          <Figure label="Region" value={r.region} />
          <Figure label="Looking for" value="An amount range" />
          <Figure label="Term" value="A term in months" />
          <Figure label="Confirmed loans on record" value={String(op.confirmedByBoth)} />
        </dl>
        <p className="mt-3 text-xs text-ink-500">{RISK}</p>
      </Card>
      <Card>
        <SectionTitle>Lenders who asked to be introduced</SectionTitle>
        <ul className="divide-y divide-line text-sm">
          <li className="py-2.5">
            <span className="font-semibold text-ink-900">A lender in the East Midlands</span>
            <span className="block text-ink-500">Member since 2024</span>
          </li>
          <li className="py-2.5">
            <span className="font-semibold text-ink-900">A lender in London</span>
            <span className="block text-ink-500">Member since 2025</span>
          </li>
        </ul>
        <p className="mt-3 text-xs text-ink-500">
          Operators would never see a lender&rsquo;s documents, balances or account details. Both sides would talk by private message and agree any loan
          with their own solicitors. Fictional example.
        </p>
      </Card>
    </section>
  );
}
