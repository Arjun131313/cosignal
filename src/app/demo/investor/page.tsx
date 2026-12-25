import { AboutProject } from "@/components/market/about-project";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Compass, FileLock2, History, LayoutDashboard, MessageSquare, ShieldCheck, Star } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { Kpi, KpiStrip, LoanTimeline, Panel } from "@/components/market/dashboard";
import { DashboardShell, type DashboardView } from "@/components/market/dashboard-shell";
import { DevelopmentCard } from "@/components/market/cards";
import { Avatar, Tag } from "@/components/market/primitives";
import { ActionList, ActivityAnswer, AwaitingKpi, InvestorPortfolio, InvestorReviews, InvestorUpdates, ResetDemo } from "@/components/dashboards/panels";
import { cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import {
  DEMO_PREFERENCES,
  DEMO_PREFERENCES_TEXT,
  INVESTOR_ACTIVITY,
  INVESTOR_CHECKS,
  INVESTOR_CHECK_STATES,
  INVESTOR_LOANS,
  INVESTOR_MESSAGES,
  compactPounds,
  developmentBySlug,
  matchesFor,
  matchesHref,
  operatorBySlug,
  whyShown,
  type InvestorCheck,
} from "@/lib/marketplace";

export const metadata: Metadata = {
  title: "Investor dashboard (demonstration)",
  description: "A made-up investor dashboard: loans, repayments due and steps waiting to be confirmed. Fictional data only.",
};

/** The demonstration has its own date, so the page reads the same for everyone. */
const AS_AT = "2026-12-17";

const CHECK_GROUPS: [InvestorCheck["group"], string][] = [
  ["checked", "Checked by somebody else"],
  ["declared", "What you told us"],
  ["eligibility", "Whether you can take part"],
];

const loanCount = (n: number) => `${n} ${n === 1 ? "loan" : "loans"}`;

export default function InvestorDashboard() {
  const live = INVESTOR_LOANS.filter((l) => l.status !== "Repaid");
  const repaid = INVESTOR_LOANS.filter((l) => l.status === "Repaid");
  const lent = live.reduce((s, l) => s + l.capital, 0);
  const back = repaid.reduce((s, l) => s + l.capital, 0);
  const operators = Array.from(new Set(INVESTOR_LOANS.map((l) => l.operatorSlug))).map((s) => operatorBySlug(s)!);
  const matches = matchesFor(DEMO_PREFERENCES);
  const upcoming = [...live].sort((a, b) => a.due.localeCompare(b.due));

  const views: DashboardView[] = [
    {
      id: "overview",
      label: "Overview",
      icon: <LayoutDashboard size={16} />,
      holds: ["portfolio", "calendar", "updates"],
      content: (
        <>
          <KpiStrip label="Overview">
            <Kpi
              label="Capital lent, live loans"
              value={compactPounds(lent)}
              note={`${live.length} loans with ${new Set(live.map((l) => l.operatorSlug)).size} operators`}
            />
            <Kpi label="Capital repaid" value={compactPounds(back)} note={`${repaid.length} loans, all confirmed by both`} tone="good" />
            <Kpi
              label="Next repayment due"
              value={new Date(upcoming[0].due).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" })}
              note={developmentBySlug(upcoming[0]?.developmentSlug ?? "")?.title}
            />
            <AwaitingKpi />
          </KpiStrip>
          <Panel id="portfolio" title="Portfolio" sub="Each step counts only when both of you confirm it. Amber means one side has confirmed.">
            <InvestorPortfolio />
            <p className="mt-3 text-xs text-ink-500">
              Try confirming one yourself on the{" "}
              <Link href="/demo/loan" className="underline">
                loan record demo
              </Link>
              . Interest terms are private to you and the operator and are not shown.
            </p>
          </Panel>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Panel id="calendar" title="Repayment calendar" sub="Capital due back, by date.">
              <ol className="space-y-3">
                {upcoming.map((l) => {
                  const d = developmentBySlug(l.developmentSlug)!;
                  const date = new Date(l.due);
                  return (
                    <li key={l.id} className="flex items-center gap-4">
                      <span className="grid w-14 shrink-0 place-items-center rounded-lg border border-line py-1.5 text-center">
                        <span className="text-xs text-ink-500">{date.toLocaleString("en-GB", { month: "short", timeZone: "Europe/London" })}</span>
                        <span className="num font-display text-xl leading-none text-ink-900">{date.getUTCDate()}</span>
                        <span className="num text-xs text-ink-500">{date.getUTCFullYear()}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink-900">{d.title}</span>
                        <span className="text-sm text-ink-600">{formatPounds(l.capital)} capital</span>
                      </span>
                      <Tag tone={l.status === "Due soon" ? "warn" : "plain"}>{l.status}</Tag>
                    </li>
                  );
                })}
              </ol>
            </Panel>
            <Panel id="updates" title="Updates" sub="From developments you have lent to.">
              <InvestorUpdates>
                <ul className="space-y-3">
                  {INVESTOR_ACTIVITY.filter((a) => a.kind !== "message").map((a) => (
                    <li key={a.date + a.text} className="flex gap-3 text-sm">
                      <span
                        className={cx(
                          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                          a.kind === "confirmed" ? "bg-signal-600" : a.kind === "one-key" ? "bg-amber-600" : a.kind === "check" ? "bg-sky-600" : "bg-ink-300",
                        )}
                        aria-hidden="true"
                      />
                      <span>
                        <span className="block text-ink-800">{a.text}</span>
                        <span className="text-xs text-ink-500">{formatDate(a.date)}</span>
                        {a.step && <ActivityAnswer {...a.step} />}
                      </span>
                    </li>
                  ))}
                </ul>
              </InvestorUpdates>
            </Panel>
          </div>
        </>
      ),
    },
    {
      id: "history",
      label: "Loan history",
      icon: <History size={16} />,
      content: (
        <>
          <Panel id="timeline" title="Loan timeline" sub="Every loan from the day funds were sent to the day capital is due.">
            <LoanTimeline loans={INVESTOR_LOANS} now={AS_AT} />
          </Panel>
          <Panel
            id="history"
            title="Transaction history"
            sub="Events both sides confirmed. Money moves between you and the operator directly, never through us."
          >
            <ul className="space-y-2 text-sm">
              {repaid
                .flatMap((l) => {
                  const d = developmentBySlug(l.developmentSlug)!;
                  return [
                    { date: l.due, text: `Capital of ${formatPounds(l.capital)} repaid: ${d.title}` },
                    { date: l.start, text: `Funds of ${formatPounds(l.capital)} sent: ${d.title}` },
                  ];
                })
                .concat(live.map((l) => ({ date: l.start, text: `Funds of ${formatPounds(l.capital)} sent: ${developmentBySlug(l.developmentSlug)!.title}` })))
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((e) => (
                  <li key={e.date + e.text} className="flex items-center gap-3 border-b border-line/70 pb-2 last:border-b-0">
                    <CheckCircle2 size={15} className="shrink-0 text-signal-600" aria-hidden="true" />
                    <span className="flex-1 text-ink-800">{e.text}</span>
                    <span className="text-xs text-ink-500">{formatDate(e.date)}</span>
                  </li>
                ))}
            </ul>
          </Panel>
        </>
      ),
    },
    {
      id: "discover",
      label: "Discover",
      icon: <Compass size={16} />,
      holds: ["saved"],
      content: (
        <>
          <Panel
            id="discover"
            title="Developments that match"
            sub={`${DEMO_PREFERENCES_TEXT} This compares facts with what you asked for. It is not a recommendation.`}
            action={
              <span className="flex gap-4">
                <Link href="/marketplace/saved" className="text-sm font-semibold text-brick-600 hover:underline">
                  Saved
                </Link>
                <Link href={matchesHref(DEMO_PREFERENCES)} className="text-sm font-semibold text-brick-600 hover:underline">
                  See all {matches.length} in the marketplace
                </Link>
              </span>
            }
          >
            <ul className="grid items-start gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
              {matches.map((m) => (
                <li key={m.development.slug} className="flex flex-col gap-2" data-testid={`match-${m.kind}`}>
                  <div>
                    <DevelopmentCard d={m.development} />
                  </div>
                  <p className="text-sm text-ink-700">
                    {whyShown(m)}
                    {INVESTOR_LOANS.some((l) => l.developmentSlug === m.development.slug) && " You already have a loan on it."}
                  </p>
                  {m.unmet.map((u) => (
                    <p key={u} className="text-sm text-amber-700">
                      Not a full match. {u}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          </Panel>
        </>
      ),
    },
    {
      id: "messages",
      label: "Messages",
      icon: <MessageSquare size={16} />,
      count: 2,
      holds: ["connections", "notifications"],
      content: (
        <>
          <Panel
            id="messages"
            title="Messages"
            sub="Private between you and each operator."
            action={
              <Link href="/demo/introductions" className="text-sm font-semibold text-brick-600 hover:underline">
                Your introductions
              </Link>
            }
          >
            <ul className="divide-y divide-line">
              {INVESTOR_MESSAGES.map((m) => {
                const o = operatorBySlug(m.operatorSlug)!;
                return (
                  <li key={m.from} className="flex gap-3 py-3">
                    <Avatar operator={o} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={cx("text-sm", m.unread ? "font-semibold text-ink-900" : "text-ink-800")}>{m.from}</span>
                        <span className="text-xs text-ink-500">{formatDate(m.date)}</span>
                      </span>
                      <AboutProject slug={m.developmentSlug} />
                      <span className="mt-0.5 block truncate text-sm text-ink-600">{m.preview}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <Panel id="connections" title="Connections" sub="Operators you have a confirmed loan with.">
              <ul className="space-y-3">
                {operators.map((o) => (
                  <li key={o.slug} className="flex items-center gap-3">
                    <Avatar operator={o} size={36} />
                    <span className="min-w-0 flex-1">
                      <Link href={`/marketplace/operators/${o.slug}`} className="text-sm font-medium text-ink-900 hover:underline">
                        {o.company}
                      </Link>
                      <span className="block text-xs text-ink-500">{loanCount(INVESTOR_LOANS.filter((l) => l.operatorSlug === o.slug).length)} together</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel id="notifications" title="Needs your attention">
              <ActionList asAt={AS_AT} />
            </Panel>
          </div>
        </>
      ),
    },
    {
      id: "reviews",
      label: "Reviews",
      icon: <Star size={16} />,
      content: (
        <>
          <Panel id="reviews" title="Reviews" sub="You can review an operator once a loan you both confirmed is repaid.">
            <InvestorReviews />
          </Panel>
        </>
      ),
    },
    {
      id: "verification",
      label: "Checks",
      icon: <ShieldCheck size={16} />,
      holds: ["documents"],
      content: (
        <>
          <Panel
            id="verification"
            title="Verification centre"
            sub="Planned before any introduction for real users, which stay switched off until we have specialist regulatory advice. Operators never see your documents or balances."
          >
            <div className="space-y-6">
              {CHECK_GROUPS.map(([group, title]) => (
                <section key={group} aria-label={title}>
                  <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
                  <ul className="mt-2 divide-y divide-line border-y border-line">
                    {INVESTOR_CHECKS.filter((c) => c.group === group).map((c) => (
                      <li key={c.label} className="grid gap-1 py-3 text-sm sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:gap-4">
                        <p className="font-medium text-ink-900">{c.label}</p>
                        <p className="text-ink-700">{c.detail}</p>
                        <p className={cx("font-semibold", c.state === "verified" ? "text-sky-700" : c.state === "under_review" ? "text-amber-700" : "text-ink-600")}>
                          {INVESTOR_CHECK_STATES[c.state]}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </Panel>
          <Panel id="documents" title="Documents" sub="Operators never see these. A checking provider would see only the identity and funds documents.">
            <ul className="space-y-2 text-sm">
              {["Passport (identity check)", "Bank statement, November 2026 (proof of funds)", "Loan agreement L-1042 (your copy)"].map((d) => (
                <li key={d} className="flex items-center gap-2 text-ink-800">
                  <FileLock2 size={15} className="text-ink-400" aria-hidden="true" /> {d}
                </li>
              ))}
            </ul>
          </Panel>
        </>
      ),
    },
  ];

  return (
    <PublicPage>
      <DashboardShell
        title="Investor dashboard"
        note={
          <>
            <Tag tone="warn">Demonstration</Tag> Sam is fictional. Nothing here is real.
          </>
        }
        label="Investor dashboard"
        views={views}
        switchTo={{ href: "/demo/operator", label: "Switch to the operator view" }}
        footer={<ResetDemo />}
        who={
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="grid h-9 w-9 text-sm place-items-center rounded-full bg-sky-100 font-semibold text-sky-700">
              SE
            </span>
            <div>
              <p className="text-sm font-semibold text-ink-900">Sam Ellery</p>
              <p className="text-xs text-ink-500">Capital investor, free plan</p>
            </div>
          </div>
        }
      />
    </PublicPage>
  );
}
