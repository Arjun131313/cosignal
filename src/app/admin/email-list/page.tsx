import type { Metadata } from "next";
import { Suspense } from "react";
import { listOwner } from "@/lib/email-list-open";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { RemoveForm } from "./form";

export const metadata: Metadata = { title: "Email list" };

async function Content() {
  const { supabase } = await requireMember("/admin/email-list");
  const [{ data: totals, error }, { data: open }] = await Promise.all([supabase.rpc("pilot_list_totals"), supabase.rpc("pilot_list_open")]);
  const owner = listOwner();
  const all = (totals ?? []).reduce((n, t) => n + t.total, 0);
  return (
    <div className="grid gap-5">
      {!(open && owner) && (
        <Notice title="Nobody can join at the moment">
          <p>
            {!owner && "The name and contact address people must be told about are not set. "}
            {!open && "Emails, the list or its deletion period are switched off."}
          </p>
        </Notice>
      )}
      <Card>
        {error || !totals ? (
          <Notice kind="warn">The totals could not be loaded.</Notice>
        ) : (
          <table className="w-full text-left">
            <caption className="sr-only">People on the email list</caption>
            <thead className="text-sm text-ink-600">
              <tr>
                <th scope="col" className="pb-2 font-medium">Joined as</th>
                <th scope="col" className="pb-2 text-right font-medium">Not confirmed</th>
                <th scope="col" className="pb-2 text-right font-medium">Last 7 days</th>
                <th scope="col" className="pb-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-y border-line">
              {totals.map((t) => (
                <tr key={t.side}>
                  <th scope="row" className="py-3 font-semibold">{t.side === "lender" ? "Investors" : "Operators"}</th>
                  <td className="num py-3 text-right">{t.unconfirmed}</td>
                  <td className="num py-3 text-right">{t.last_week}</td>
                  <td className="num py-3 text-right">{t.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {all > 0 && (
          <div className="mt-5">
            {/* A plain link: a prefetch would count as taking a copy. */}
            <a href="/admin/email-list/download" className={buttonClass("primary", "md")}>
              Download the list
            </a>
            <p className="mt-3 max-w-2xl text-sm text-ink-600">
              A spreadsheet file with every address. Each download is logged. Only people who confirmed their address are in it. Addresses nobody confirms are deleted after 7 days. Before each email, take a fresh copy, take anybody who is no longer in it off the email service, and remove here anybody who has unsubscribed there.
            </p>
          </div>
        )}
      </Card>
      <Card>
        <SectionTitle>Take somebody off the list</SectionTitle>
        <RemoveForm />
      </Card>
    </div>
  );
}

export default function EmailListPage() {
  return (
    <>
      <PageHeader title="Email list" sub="People who are not members and asked for news." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
