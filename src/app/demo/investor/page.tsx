import type { Metadata } from "next";
import Link from "next/link";
import {
  Bell,
  BookmarkCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Compass,
  FileLock2,
  History,
  LayoutDashboard,
  MessageSquare,
  Newspaper,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { DashboardShell, KeysMini, Kpi, Panel } from "@/components/market/dashboard";
import { DevelopmentCard } from "@/components/market/cards";
import { Avatar, Tag } from "@/components/market/primitives";
import { DemoActionButton } from "@/components/market/actions";
import { cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import { DEVELOPMENTS, INVESTOR_ACTIVITY, INVESTOR_CHECKS, INVESTOR_LOANS, INVESTOR_MESSAGES, compactPounds, developmentBySlug, operatorBySlug } from "@/lib/marketplace";

export const metadata: Metadata = { title: "Investor dashboard (demonstration)" };

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "discover", label: "Discover operators", icon: Compass },
  { id: "portfolio", label: "Portfolio", icon: Building2, count: 3 },
  { id: "calendar", label: "Repayment calendar", icon: CalendarDays },
  { id: "updates", label: "Updates", icon: Newspaper, count: 2 },
  { id: "messages", label: "Messages", icon: MessageSquare, count: 2 },
  { id: "connections", label: "Connections", icon: Users },
  { id: "history", label: "Transaction history", icon: History },
  { id: "saved", label: "Saved", icon: BookmarkCheck },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "verification", label: "Verification centre", icon: ShieldCheck },
  { id: "documents", label: "Documents", icon: FileLock2 },
  { id: "notifications", label: "Notifications", icon: Bell },
];

const loanCount = (n: number) => `${n} ${n === 1 ? "loan" : "loans"}`;

export default function InvestorDashboard() {
  const live = INVESTOR_LOANS.filter((l) => l.status !== "Repaid");
  const repaid = INVESTOR_LOANS.filter((l) => l.status === "Repaid");
  const lent = live.reduce((s, l) => s + l.capital, 0);
  const back = repaid.reduce((s, l) => s + l.capital, 0);
  const awaiting = live.filter((l) => l.milestones.some((x) => x.op && !x.inv)).length;
  const operators = Array.from(new Set(INVESTOR_LOANS.map((l) => l.operatorSlug))).map((s) => operatorBySlug(s)!);
  const suggestions = DEVELOPMENTS.filter((d) => d.status === "Seeking capital" && ["HMO", "BRRR", "Refurbishment"].includes(d.strategy) && !INVESTOR_LOANS.some((l) => l.developmentSlug === d.slug)).slice(0, 3);
  const upcoming = [...live].sort((a, b) => a.due.localeCompare(b.due));

  return (
    <PublicPage>
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <h1 className="font-display text-2xl text-ink-900">Investor dashboard</h1>
          <p className="flex items-center gap-2 text-sm text-ink-600">
            <Tag tone="warn">Demonstration</Tag> Signed in as a fictional investor. Nothing here is real.
          </p>
        </div>
      </div>
      <DashboardShell
        role="investor"
        nav={NAV}
        switchTo={{ href: "/demo/operator", label: "Switch to the operator view" }}
        who={
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full bg-sky-100 font-semibold text-sky-700">
              SE
            </span>
            <div>
              <p className="font-semibold text-ink-900">Sam Ellery</p>
              <p className="text-xs text-ink-500">Capital investor, free plan</p>
            </div>
          </div>
        }
      >
        <section id="overview" aria-label="Overview" className="grid scroll-mt-6 grid-cols-2 gap-4 xl:grid-cols-4">
          <Kpi label="Capital lent, live loans" value={compactPounds(lent)} note={`${live.length} loans with ${new Set(live.map((l) => l.operatorSlug)).size} operators`} />
          <Kpi label="Capital repaid" value={compactPounds(back)} note={`${repaid.length} loans, all confirmed by both`} tone="good" />
          <Kpi label="Next repayment due" value={formatDate(upcoming[0]?.due).replace(/ \d{4}$/, "")} note={developmentBySlug(upcoming[0]?.developmentSlug ?? "")?.title} />
          <Kpi label="Waiting for you" value={String(awaiting)} note="milestones to confirm" tone={awaiting ? "warn" : undefined} />
        </section>

        <Panel id="portfolio" title="Portfolio" sub="Each step counts only when both of you confirm it. Amber means one side has confirmed.">
          <div className="relative overflow-x-auto" role="region" aria-label="Portfolio table" tabIndex={0}>
            <table className="w-full min-w-[40rem] text-sm">
              <caption className="sr-only">Your loans</caption>
              <thead className="text-left text-xs text-ink-500">
                <tr className="border-b border-line">
                  <th className="py-2 pr-3 font-medium">Development</th>
                  <th className="py-2 pr-3 font-medium">Capital lent</th>
                  <th className="py-2 pr-3 font-medium">Due</th>
                  <th className="py-2 pr-3 font-medium">Milestones</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {INVESTOR_LOANS.map((l) => {
                  const d = developmentBySlug(l.developmentSlug)!;
                  const o = operatorBySlug(l.operatorSlug)!;
                  const both = l.milestones.filter((x) => x.op && x.inv).length;
                  const pending = l.milestones.find((x) => x.op && !x.inv);
                  return (
                    <tr key={l.id} className="border-b border-line/70 align-top last:border-b-0">
                      <td className="py-3 pr-3">
                        <Link href={`/marketplace/developments/${d.slug}`} className="font-medium text-ink-900 hover:underline">
                          {d.title}
                        </Link>
                        <span className="flex items-center gap-1.5 text-xs text-ink-500">
                          <Avatar operator={o} size={16} /> {o.company}
                        </span>
                      </td>
                      <td className="num py-3 pr-3 font-semibold">{formatPounds(l.capital)}</td>
                      <td className="py-3 pr-3 text-ink-700">{formatDate(l.due)}</td>
                      <td className="py-3 pr-3">
                        <span className="flex items-center gap-1.5">
                          {l.milestones.map((x) => (
                            <KeysMini key={x.label} op={x.op} inv={x.inv} />
                          ))}
                        </span>
                        <span className="text-xs text-ink-500">
                          {both} of {l.milestones.length} confirmed by both
                        </span>
                        {pending && (
                          <DemoActionButton what="Confirming a milestone on a fictional loan" className="mt-1 block text-xs font-semibold text-amber-700 underline underline-offset-2">
                            Confirm “{pending.label}”
                          </DemoActionButton>
                        )}
                      </td>
                      <td className="py-3">
                        <Tag tone={l.status === "Repaid" ? "good" : l.status === "Due soon" ? "warn" : "plain"}>{l.status}</Tag>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-500">
            Try the full two-key record on the <Link href="/demo" className="underline">loan record demo</Link>. Interest terms are private to you and the operator and are not shown.
          </p>
        </Panel>

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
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
            <ul className="space-y-3">
              {INVESTOR_ACTIVITY.filter((a) => a.kind !== "message").map((a) => (
                <li key={a.date + a.text} className="flex gap-3 text-sm">
                  <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", a.kind === "confirmed" ? "bg-signal-600" : a.kind === "one-key" ? "bg-amber-600" : a.kind === "check" ? "bg-sky-600" : "bg-ink-300")} aria-hidden="true" />
                  <span>
                    <span className="block text-ink-800">{a.text}</span>
                    <span className="text-xs text-ink-500">{formatDate(a.date)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <Panel id="discover" title="Discover operators" sub="Open developments that match your preferences: HMO, BRRR and refurbishment, 9 to 18 months." action={<Link href="/marketplace?strategies=HMO,BRRR,Refurbishment&open=1" className="text-sm font-semibold text-brick-600 hover:underline">See all matches</Link>}>
          <ul className="grid gap-5 md:grid-cols-3">
            {suggestions.map((d) => (
              <li key={d.slug}>
                <DevelopmentCard d={d} />
              </li>
            ))}
          </ul>
        </Panel>

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <Panel id="messages" title="Messages" sub="Private between you and each operator." action={<Link href="/demo/introductions" className="text-sm font-semibold text-brick-600 hover:underline">Your introductions</Link>}>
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
                      <span className="block truncate text-sm text-ink-600">{m.preview}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel id="connections" title="Connections" sub="Operators you have a confirmed loan with.">
            <ul className="space-y-3">
              {operators.map((o) => (
                <li key={o.slug} className="flex items-center gap-3">
                  <Avatar operator={o} size={36} />
                  <span className="min-w-0 flex-1">
                    <Link href={`/marketplace/operators/${o.slug}`} className="text-sm font-medium text-ink-900 hover:underline">
                      {o.company}
                    </Link>
                    <span className="block text-xs text-ink-500">
                      {loanCount(INVESTOR_LOANS.filter((l) => l.operatorSlug === o.slug).length)} together
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <Panel id="history" title="Transaction history" sub="Events both sides confirmed. Money moves between you and the operator directly, never through us.">
          <ul className="space-y-2 text-sm">
            {repaid.flatMap((l) => {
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

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <Panel id="saved" title="Saved" sub="Operators and developments you follow, kept in this browser.">
            <Link href="/marketplace/saved" className="inline-flex h-10 items-center rounded-md bg-ink-900 px-4 text-sm font-semibold text-white">
              Open saved
            </Link>
          </Panel>
          <Panel id="reviews" title="Reviews" sub="You can review an operator once a loan you both confirmed is repaid.">
            <p className="text-sm text-ink-700">2 reviews left. 1 review can be written for Harbourline Developments.</p>
            <DemoActionButton what="Writing a review" className="mt-3 inline-flex h-10 items-center rounded-md px-4 text-sm font-semibold ring-1 ring-inset ring-ink-200 hover:ring-ink-400">
              Write a review
            </DemoActionButton>
          </Panel>
        </div>

        <Panel id="verification" title="Verification centre" sub="Planned before any introduction for real users, which stay switched off until we have specialist regulatory advice. Operators never see your documents or balances.">
          <ul className="grid gap-3 sm:grid-cols-2">
            {INVESTOR_CHECKS.map((c) => (
              <li key={c.label} className="rounded-xl border border-line p-4">
                <p className="flex items-center justify-between gap-2 font-medium text-ink-900">
                  {c.label}
                  <Tag tone={c.state === "passed" ? "good" : c.state === "pending" ? "plain" : "warn"}>
                    {c.state === "passed" ? <CheckCircle2 size={12} aria-hidden="true" /> : <Clock size={12} aria-hidden="true" />}
                    {c.state === "passed" ? "Passed" : c.state === "pending" ? "In review" : "Waiting for legal advice"}
                  </Tag>
                </p>
                <p className="mt-1 text-sm text-ink-600">{c.detail}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <Panel id="documents" title="Documents" sub="Only you and the checking provider can open these.">
            <ul className="space-y-2 text-sm">
              {["Passport (identity check)", "Bank statement, November 2026 (proof of funds)", "Loan agreement L-1042 (your copy)"].map((d) => (
                <li key={d} className="flex items-center gap-2 text-ink-800">
                  <FileLock2 size={15} className="text-ink-400" aria-hidden="true" /> {d}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel id="notifications" title="Notifications">
            <ul className="space-y-2 text-sm text-ink-800">
              <li>Repayment on the Armley terrace is due in 10 weeks.</li>
              <li>A saved operator, Larchmere Living, listed a new development.</li>
              <li>Your monthly portfolio report for November is ready.</li>
            </ul>
          </Panel>
        </div>
      </DashboardShell>
    </PublicPage>
  );
}
