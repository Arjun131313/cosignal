import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CheckCircle2, Eye, FileLock2, Inbox, LayoutDashboard, Newspaper, ShieldCheck, Star } from "lucide-react";
import { PublicPage } from "@/components/site-chrome";
import { Kpi, KpiStrip, Panel } from "@/components/market/dashboard";
import { DashboardShell, type DashboardView } from "@/components/market/dashboard-shell";
import { Avatar, Photo, Tag } from "@/components/market/primitives";
import { OpenEnquiriesKpi, OperatorEnquiries, OperatorMilestoneNotice, OperatorReviews, OperatorUpdates, ResetDemo } from "@/components/dashboards/panels";
import { statusTone } from "@/components/market/cards";
import { ViewsChart } from "@/components/market/charts";
import { cx } from "@/components/ui";
import { formatDate, formatPounds } from "@/lib/format";
import { OPERATOR_PROFILE_VIEWS, OPERATOR_REPAYMENTS, compactPounds, developmentsFor, disclosureScore, operatorBySlug } from "@/lib/marketplace";

export const metadata: Metadata = {
  title: "Operator dashboard (demonstration)",
  description: "A made-up operator dashboard: loans, repayments due and steps waiting to be confirmed. Fictional data only.",
};

export default function OperatorDashboard() {
  const o = operatorBySlug("fernhollow")!;
  const devs = developmentsFor(o.slug);
  const owed = OPERATOR_REPAYMENTS.filter((r) => r.state === "On track");
  const latest = OPERATOR_PROFILE_VIEWS.at(-1)!;
  const passed = o.checks.filter((c) => c.state === "passed").length;
  const ds = disclosureScore(o);

  const views: DashboardView[] = [
    {
      id: "overview",
      label: "Overview",
      icon: <LayoutDashboard size={16} />,
      holds: ["performance", "developments", "notifications"],
      content: (
        <>
          <KpiStrip label="Overview">
            <Kpi label="Profile views this month" value={String(latest.views)} note={`${latest.saves} investors saved your profile`} />
            <OpenEnquiriesKpi />
            <Kpi
              label="Capital outstanding"
              value={compactPounds(o.outstanding)}
              note={`${owed.length} loans, ${new Set(owed.map((r) => r.investor)).size} investors`}
            />
            <Kpi label="Repaid on time" value={`${o.repaidOnTime} of ${o.loansDue}`} note="confirmed by both" tone="good" />
          </KpiStrip>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
            <Panel id="performance" title="Interest in your profile" sub="Profile views and saves over the last six months.">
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
            <Panel id="notifications" title="Notifications">
              <ul className="space-y-2 text-sm text-ink-800">
                <li className="flex gap-2">
                  <Eye size={15} className="mt-0.5 shrink-0 text-ink-400" aria-hidden="true" /> 21 investors saved your profile this month.
                </li>
                <OperatorMilestoneNotice />
                <li>Your November investor report was sent automatically to 3 investors.</li>
              </ul>
            </Panel>
          </div>
          <Panel
            id="developments"
            title="My developments"
            sub="What investors see on the marketplace."
            action={
              <Link href={`/marketplace/operators/${o.slug}`} className="text-sm font-semibold text-brick-600 hover:underline">
                View my public profile
              </Link>
            }
          >
            <ul className="divide-y divide-line">
              {devs.map((d) => (
                <li key={d.slug} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3">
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
                  <span className="max-sm:ml-24 max-sm:w-full">
                    <Tag tone={statusTone(d.status)}>{d.status}</Tag>
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/demo/list" className="mt-4 inline-flex h-10 items-center rounded-md bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-800">
              List a development
            </Link>
          </Panel>
        </>
      ),
    },
    {
      id: "enquiries",
      label: "Enquiries",
      icon: <Inbox size={16} />,
      count: 3,
      holds: ["messages"],
      content: (
        <>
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
            <OperatorEnquiries />
          </Panel>
          <Panel
            id="messages"
            title="Messages"
            action={
              <Link href="/demo/introductions?as=operator&id=INT-101" className="text-sm font-semibold text-brick-600 hover:underline">
                Open the messages
              </Link>
            }
          >
            <p className="text-sm text-ink-700">2 unread messages from investors on the Sneinton HMO.</p>
          </Panel>
        </>
      ),
    },
    {
      id: "updates",
      label: "Post an update",
      icon: <Newspaper size={16} />,
      content: (
        <>
          <Panel
            id="updates"
            title="Post a monthly update"
            sub="Investors on the loan see each update and can ask about it. Updates can be corrected, never deleted."
          >
            <OperatorUpdates operatorSlug={o.slug} />
          </Panel>
        </>
      ),
    },
    {
      id: "calendar",
      label: "Repayments",
      icon: <CalendarDays size={16} />,
      holds: ["investors"],
      content: (
        <>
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
          <Panel
            id="investors"
            title="Investors"
            sub="Shown by a label you choose. Their identity documents, balances and bank details are never shared with you."
          >
            <p className="text-sm text-ink-700">
              {o.totalInvestors} investors in total, {o.repeatInvestors} have lent to you more than once.
            </p>
          </Panel>
        </>
      ),
    },
    {
      id: "reviews",
      label: "Reviews",
      icon: <Star size={16} />,
      content: (
        <>
          <Panel id="reviews" title="Reviews">
            <OperatorReviews operatorSlug={o.slug} />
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
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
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
            <Panel
              id="documents"
              title="Documents"
              sub="In the simulation, investors open these after both sides accept an introduction. Not used for real users while introductions are switched off."
            >
              <ul className="space-y-2 text-sm">
                {(devs[0]?.documents ?? []).map((d) => (
                  <li key={d.name} className="flex items-center gap-2 text-ink-800">
                    <FileLock2 size={15} className="text-ink-400" aria-hidden="true" /> {d.name}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </>
      ),
    },
  ];

  return (
    <PublicPage>
      <DashboardShell
        title="Operator dashboard"
        note={
          <>
            <Tag tone="warn">Demonstration</Tag> {o.company} is fictional. Nothing here is real.
          </>
        }
        label="Operator dashboard"
        views={views}
        switchTo={{ href: "/demo/investor", label: "Switch to the investor view" }}
        footer={<ResetDemo />}
        who={
          <div className="flex items-center gap-3">
            <Avatar operator={o} size={36} />
            <div>
              <p className="text-sm font-semibold text-ink-900">{o.lead.name}</p>
              <p className="text-xs text-ink-500">
                {o.company}, {o.plan} plan
              </p>
            </div>
          </div>
        }
      />
    </PublicPage>
  );
}
