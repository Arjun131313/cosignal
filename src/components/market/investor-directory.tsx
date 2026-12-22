"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ShieldCheck, UserRound } from "lucide-react";
import { DemoActionButton } from "@/components/market/actions";
import { useJoin } from "@/components/onboarding/store";
import { buttonClass, cx } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { filterInvestors, INVESTOR_PROFILES, NO_INVESTOR_FILTERS, type InvestorFilters, type InvestorProfile } from "@/lib/marketplace/investors";
import { REGIONS, STRATEGIES, type Region, type Strategy } from "@/lib/marketplace/types";
import { allPassed, investorAsSeenByOperator, operatorChecks } from "@/lib/onboarding";

const select = "h-10 w-full min-w-0 rounded-lg border border-line bg-white px-3 text-sm";

function fromParams(sp: URLSearchParams): InvestorFilters {
  const strategy = sp.get("strategy") ?? "";
  const region = sp.get("region") ?? "";
  const months = Number(sp.get("months"));
  return {
    strategy: (STRATEGIES as readonly string[]).includes(strategy) ? (strategy as Strategy) : "",
    region: (REGIONS as readonly string[]).includes(region) ? (region as Region) : "",
    months: months >= 3 && months <= 36 ? months : null,
    fundsChecked: sp.get("funds") === "1",
  };
}

export function InvestorDirectory() {
  const sp = useSearchParams();
  const [f, setF] = useState<InvestorFilters>(() => fromParams(new URLSearchParams(sp.toString())));
  const join = useJoin();
  const operatorReady = allPassed(operatorChecks(join.operator));
  // The visitor's own demonstration profile appears only if they opted in on /demo/join and their identity check passed.
  const mine = investorAsSeenByOperator(join.investor);
  const own: InvestorProfile | null = mine && mine.checksPassed.includes("Identity")
    ? {
        ref: "Your profile",
        checksPassed: mine.checksPassed as InvestorProfile["checksPassed"],
        strategies: mine.strategies as Strategy[],
        regions: mine.regions as Region[],
        durationMonths: mine.durationMonths,
        joined: "2026-12",
        fictional: true,
      }
    : null;
  const list = filterInvestors(f, own ? [own, ...INVESTOR_PROFILES] : INVESTOR_PROFILES);

  return (
    <div className="grid gap-6">
      <div className={cx("rounded-lg border p-4 text-sm", operatorReady ? "border-signal-600/30 bg-signal-50" : "border-amber-600/30 bg-amber-50 text-amber-700")} data-testid="operator-gate">
        {operatorReady ? (
          <p>You have completed the operator sign-up checks in this demonstration, so you can browse investor profiles.</p>
        ) : (
          <p>
            In the live service only operators who have completed their sign-up checks could see these profiles. Here you can look around anyway.{" "}
            <Link href="/demo/join" className="font-semibold underline underline-offset-2">
              Try the operator checks
            </Link>
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="group" aria-label="Filter investor profiles">
        <label className="grid min-w-0 gap-1 text-xs font-medium text-ink-700">
          Strategy
          <select className={select} value={f.strategy} onChange={(e) => setF({ ...f, strategy: e.target.value as Strategy | "" })}>
            <option value="">Any</option>
            {STRATEGIES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-xs font-medium text-ink-700">
          Region
          <select className={select} value={f.region} onChange={(e) => setF({ ...f, region: e.target.value as Region | "" })}>
            <option value="">Any</option>
            {REGIONS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-xs font-medium text-ink-700">
          Loan length
          <select className={select} value={f.months ?? ""} onChange={(e) => setF({ ...f, months: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Any</option>
            {[6, 9, 12, 15, 18, 24, 36].map((m) => (
              <option key={m} value={m}>
                {m} months
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm text-ink-700">
          <input type="checkbox" checked={f.fundsChecked} onChange={(e) => setF({ ...f, fundsChecked: e.target.checked })} />
          Proof of funds passed
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-700">
        <p aria-live="polite" data-testid="investor-count">
          {list.length} fictional {list.length === 1 ? "profile" : "profiles"}
        </p>
        <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setF(NO_INVESTOR_FILTERS)}>
          Clear filters
        </button>
      </div>

      {list.length === 0 ? (
        <p className="rounded-lg border border-line bg-white p-6 text-sm text-ink-700">No profiles match these filters. Try a wider loan length or another region.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="investor-list">
          {list.map((x) => (
            <li key={x.ref} className="grid min-w-0 content-start gap-3 rounded-[var(--radius-card)] border border-line bg-white p-5" data-testid="investor-card">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-md bg-ink-100 text-ink-500">
                  <UserRound size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-ink-900">{x.ref === "Your profile" ? "Your profile (demonstration)" : `Investor ${x.ref}`}</p>
                  <p className="text-xs text-ink-500">Joined {formatDate(`${x.joined}-01`).replace(/^\d+ /, "")}, fictional</p>
                </div>
              </div>
              <ul className="flex flex-wrap gap-1.5" aria-label="Checks passed">
                {x.checksPassed.map((c) => (
                  <li key={c} className="inline-flex items-center gap-1 rounded-md bg-signal-50 px-2.5 py-1 text-xs font-medium text-signal-700">
                    <ShieldCheck size={12} aria-hidden="true" /> {c} checked by provider (simulated)
                  </li>
                ))}
              </ul>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                <dt className="text-ink-500">Interested in</dt>
                <dd className="text-ink-900">{x.strategies.join(", ")}</dd>
                <dt className="text-ink-500">Regions</dt>
                <dd className="text-ink-900">{x.regions.join(", ")}</dd>
                <dt className="text-ink-500">Loan length</dt>
                <dd className="text-ink-900">
                  {x.durationMonths[0]} to {x.durationMonths[1]} months
                </dd>
              </dl>
              <DemoActionButton
                what="Inviting an investor to an introduction"
                simulate={x.ref === "Your profile" ? undefined : { href: `/demo/introductions?invite=${x.ref}`, label: "Try it in the simulation" }}
                className={cx(buttonClass("secondary", "sm"), "justify-self-start")}
                body="This investor profile is fictional. When the marketplace goes live, this is where an operator who has completed their checks would invite an investor to an introduction, which the investor could accept or decline. Introductions may be a regulated activity in the UK, so this stays switched off for real users until a specialist solicitor has advised in writing on how to do it lawfully."
              >
                Invite to an introduction
              </DemoActionButton>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-ink-500">
        Investors choose whether to appear here, and can stop at any time. Profiles never show a name, documents, balances or how much someone might lend.
        A passed check confirms identity or that funds were evidenced on one date; it is not a credit check and says nothing about whether someone will
        lend.
      </p>
    </div>
  );
}
