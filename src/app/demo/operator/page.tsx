import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Building2, CalendarDays, CheckCircle2, Eye, FileLock2, History, Inbox, LayoutDashboard, MessageSquare, Newspaper, ShieldCheck, Star, Users } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { DashboardShell, Kpi, Panel } from "@/components/market/dashboard";
import { Avatar, Photo, Stars, Tag } from "@/components/market/primitives";
import { DemoActionButton } from "@/components/market/actions";
import { statusTone } from "@/components/market/cards";
import { ViewsChart } from "@/components/market/charts";
import { cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import {
  OPERATOR_ENQUIRIES,
  OPERATOR_PROFILE_VIEWS,
  OPERATOR_REPAYMENTS,
  averageRating,
  compactPounds,
  developmentsFor,
  disclosureScore,
  operatorBySlug,
} from "@/lib/marketplace";

export const metadata: Metadata = { title: "Operator dashboard (demonstration)" };

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "developments", label: "My developments", icon: Building2, count: 3 },
  { id: "enquiries", label: "Enquiries", icon: Inbox, count: 3 },
  { id: "calendar", label: "Repayment calendar", icon: CalendarDays },
  { id: "updates", label: "Post an update", icon: Newspaper },
  { id: "investors", label: "Investors", icon: Users },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "performance", label: "Historical performance", icon: History },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "verification", label: "Verification centre", icon: ShieldCheck },
  { id: "documents", label: "Documents", icon: FileLock2 },
  { id: "notifications", label: "Notifications", icon: Bell },
];

export default function OperatorDashboard() {
  const o = operatorBySlug("fernhollow")!;
  const devs = developmentsFor(o.slug);
  const owed = OPERATOR_REPAYMENTS.filter((r) => r.state === "On track");
  const views = OPERATOR_PROFILE_VIEWS.at(-1)!;
  const passed = o.checks.filter((c) => c.state === "passed").length;
  const ds = disclosureScore(o);

  return (
    <PublicPage>
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <h1 className="font-display text-2xl text-ink-900">Operator dashboard</h1>
          <p className="flex items-center gap-2 text-sm text-ink-600">
            <Tag tone="warn">Demonstration</Tag> Signed in as a fictional operator. Nothing here is real.
          </p>
        </div>
      </div>
      <DashboardShell
        role="operator"
        nav={NAV}
        switchTo={{ href: "/demo/investor", label: "Switch to the investor view" }}
        who={
          <div className="flex items-center gap-3">
            <Avatar operator={o} size={44} />
            <div>
              <p className="font-semibold text-ink-900">{o.lead.name}</p>
              <p className="text-xs text-ink-500">
                {o.company}, {o.plan} plan
              </p>
            </div>
          </div>
        }
      >
        <section id="overview" aria-label="Overview" className="grid scroll-mt-6 grid-cols-2 gap-4 xl:grid-cols-4">
          <Kpi label="Profile views this month" value={String(views.views)} note={`${views.saves} investors saved your profile`} />
          <Kpi label="Open enquiries" value={String(OPERATOR_ENQUIRIES.length)} note="on the Sneinton HMO" />
          <Kpi label="Capital outstanding" value={compactPounds(o.outstanding)} note={`${owed.length} loans, ${new Set(owed.map((r) => r.investor)).size} investors`} />
          <Kpi label="Repaid on time" value={`${o.repaidOnTime} of ${o.loansDue}`} note="confirmed by both" tone="good" />
        </section>

        <Panel id="developments" title="My developments" sub="What investors see on the marketplace." action={<Link href={`/marketplace/operators/${o.slug}`} className="text-sm font-semibold text-brick-600 hover:underline">View my public profile</Link>}>
          <ul className="divide-y divide-line">
            {devs.map((d) => (
              <li key={d.slug} className="flex flex-wrap items-center gap-4 py-3">
                <span className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-paper-2">
                  <Photo stem={d.photos[0]} alt="" />
                </span>
                <span className="min-w-0 flex-1">
                  <Link href={`/marketplace/developments/${d.slug}`} className="font-medium text-ink-900 hover:underline">
                    {d.title}
                  </Link>
                  <span className="block text-sm text-ink-600">
                    {d.stage}. {compactPounds(d.fundingRequired)} funding need, {d.enquiries} enquiries
                  </span>
                </span>
                <Tag tone={statusTone(d.status)}>{d.status}</Tag>
              </li>
            ))}
          </ul>
          <Link href="/demo/list" className="mt-4 inline-flex h-10 items-center rounded-md bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-800">
            List a development
          </Link>
        </Panel>

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <Panel
            id="enquiries"
            title="Enquiries"
            sub="Investors who asked about a listing. You see which checks they passed, never their documents or balances."
            action={
              <Link href="/demo/introductions?as=operator" className="text-sm font-semibold text-brick-600 hover:underline">
                Answer introduction requests
              </Link>
            }
          >
            <ul className="space-y-3">
              {OPERATOR_ENQUIRIES.map((e) => (
                <li key={e.date + e.who} className="rounded-xl border border-line p-3 text-sm">
                  <p className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink-900">{e.who}</span>
                    <span className="text-xs text-ink-500">{formatDate(e.date)}</span>
                  </p>
                  <p className="mt-1 text-ink-700">{e.note}</p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel id="calendar" title="Repayment calendar" sub="Capital you have agreed to repay, by investor.">
            <ul className="space-y-2.5 text-sm">
              {OPERATOR_REPAYMENTS.map((r) => (
                <li key={r.ref} className="flex items-center justify-between gap-3 border-b border-line/70 pb-2.5 last:border-b-0">
                  <span>
                    <span className="block font-medium text-ink-900">{r.investor}</span>
                    <span className="text-xs text-ink-500">
                      {r.project}, due {formatDate(r.due)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="num block font-semibold">{formatPounds(r.capital)}</span>
                    <Tag tone={r.state === "Repaid on time" ? "good" : "plain"}>{r.state}</Tag>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <Panel id="updates" title="Post a monthly update" sub="Investors on the loan confirm or query each update. Updates can be corrected, never deleted.">
          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="rounded-xl border border-dashed border-ink-300 p-4 text-sm text-ink-600">
              Sneinton HMO, December 2026: last update 46% complete. Add photos, progress and any delays.
            </div>
            <DemoActionButton what="Posting an update" className="inline-flex h-10 items-center rounded-md bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-800">
              Write update
            </DemoActionButton>
          </div>
        </Panel>

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <Panel id="investors" title="Investors" sub="Shown by a label you choose. Their identity documents, balances and bank details are never shared with you.">
            <p className="text-sm text-ink-700">
              {o.totalInvestors} investors in total, {o.repeatInvestors} have lent to you more than once.
            </p>
          </Panel>
          <Panel id="messages" title="Messages">
            <p className="text-sm text-ink-700">2 unread messages from investors on the Sneinton HMO.</p>
          </Panel>
        </div>

        <Panel id="performance" title="Historical performance" sub="Profile views and saves over the last six months.">
          <ViewsChart data={OPERATOR_PROFILE_VIEWS} />
          <table className="sr-only">
            <caption>Profile views and saves by month</caption>
            <tbody>
              {OPERATOR_PROFILE_VIEWS.map((v) => (
                <tr key={v.month}>
                  <td>{v.month}</td>
                  <td>{v.views} views</td>
                  <td>{v.saves} saves</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <Panel id="reviews" title="Reviews">
            <Stars value={averageRating(o)} count={o.reviews.length} />
            <p className="mt-2 text-sm text-ink-700">You can reply to a review. You cannot hide or remove one.</p>
          </Panel>
          <Panel id="verification" title="Verification centre" sub={`${passed} of ${o.checks.length} checks passed.`}>
            <ul className="space-y-1.5 text-sm">
              {o.checks.map((c) => (
                <li key={c.key} className="flex items-center gap-2">
                  <CheckCircle2 size={15} className={cx(c.state === "passed" ? "text-sky-600" : "text-amber-600")} aria-hidden="true" />
                  {c.label}
                </li>
              ))}
            </ul>
            {ds !== null && (
              <p className="mt-3 text-xs text-ink-500">
                {o.chargesRecorded} of {o.chargesRegistered} registered charges are matched to loans recorded here.
              </p>
            )}
          </Panel>
        </div>

        <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
          <Panel id="documents" title="Documents" sub="In the simulation, investors open these after both sides accept an introduction. Not used for real users while introductions are switched off.">
            <ul className="space-y-2 text-sm">
              {(devs[0]?.documents ?? []).map((d) => (
                <li key={d.name} className="flex items-center gap-2 text-ink-800">
                  <FileLock2 size={15} className="text-ink-400" aria-hidden="true" /> {d.name}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel id="notifications" title="Notifications">
            <ul className="space-y-2 text-sm text-ink-800">
              <li className="flex gap-2">
                <Eye size={15} className="mt-0.5 shrink-0 text-ink-400" aria-hidden="true" /> 21 investors saved your profile this month.
              </li>
              <li>You confirmed &ldquo;Works started&rdquo; on the Sneinton HMO. Waiting for one investor to confirm.</li>
              <li>Your November investor report was sent automatically to 3 investors.</li>
            </ul>
          </Panel>
        </div>
      </DashboardShell>
    </PublicPage>
  );
}
