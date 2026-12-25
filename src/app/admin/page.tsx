import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { SUPPORT_PAGES } from "@/lib/app-menu";
import { needsStaff } from "@/lib/verification";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Staff" };

async function Content() {
  // Staff only, and only after two-step sign-in (see memberRedirect).
  const { ctx, supabase } = await requireMember("/admin");
  const supportOnly = ctx.staffRoles.every((r) => r === "support");
  const { data: applications } = supportOnly ? { data: null } : await supabase.rpc("application_queue");
  const toDo = applications?.filter((a) => needsStaff(a)).length ?? 0;
  const { count: waiting } = await supabase.from("contact_messages").select("id", { count: "exact", head: true }).eq("status", "open");
  const { count: problems } = await supabase.from("site_problems").select("route", { count: "exact", head: true }).gte("last_at", new Date(new Date().getTime() - 86_400_000).toISOString());
  const { count: asked } = await supabase.from("invitation_requests").select("id", { count: "exact", head: true }).is("invited_at", null).not("confirmed_at", "is", null);
  return (
    <Card>
      <p className="text-ink-700">Signed in as staff ({ctx.staffRoles.join(", ")}) with two-step sign-in.</p>
      <div className="mt-4">
        <Notice>Every staff action is written to the audit log. Private messages are blocked by the database, except one that a member has reported.</Notice>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {[
            ["/admin/applications", `Applications${toDo ? ` (${toDo} to work on)` : ""}`, "Check and approve members before they can discover anyone. Two people decide."],
            ["/admin/help", "Questions and complaints", "What members have asked us, oldest first."],
            ["/admin/loans", "Disputed loans", "Loans where the two sides disagree about a step."],
            ["/admin/members", "Members", "Find a member, suspend an account or help with a lost phone."],
            ["/admin/companies", "Company letters", "Print and post a code to a company's registered office, so an operator can show they run it."],
            ["/admin/listings", "Listings waiting for checks", "Check wording and completeness before a listing is published."],
            ["/admin/reports", "Reports from members", "Updates, reviews, past projects and messages that a member has reported."],
            ["/admin/messages", `Contact form messages${waiting ? ` (${waiting} to answer)` : ""}`, "Sent through the contact form. Reply by email, then mark them as answered."],
            ["/admin/integrity", "Track record reviews", "Possible connections between the two sides, or unusually fast repayments."],
            ["/admin/invites", `Early access${asked ? ` (${asked} to answer)` : ""}`, "Answer applications, send invitations and see which have been used."],
            ["/admin/email-list", "Email list", "How many people have joined, a copy of the list, and taking somebody off it."],
            ["/admin/memberships", "Memberships", "Who is on which plan, and payments that failed."],
            ["/admin/numbers", "Numbers", "How people find the site, how checks are going, and how many are meeting. Totals only."],
            ["/admin/legal/privacy", "Privacy notice and member terms", "Drafts for the solicitor. Visitors cannot see them yet."],
            ["/admin/problems", `Site problems${problems ? ` (${problems} in the last day)` : ""}`, "Pages, emails and automatic jobs that failed, with the reference people were shown."],
            ...(ctx.staffRoles.includes("admin") ? [["/admin/activity", "Activity log", "Who did what, and when. Administrators only."]] : []),
            ["/admin/retention", "Deleting old data", "How long each kind of data is kept, and what is past its period."],
          ]
            .filter(([href]) => !supportOnly || (SUPPORT_PAGES as readonly string[]).includes(href))
            .map(([href, title, text]) => (
            <li key={href}>
              <Link href={href} className="group flex items-center justify-between gap-4 py-4">
                <span>
                  <span className="block font-semibold text-ink-900 group-hover:underline">{title}</span>
                  <span className="block text-sm text-ink-600">{text}</span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-ink-500" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export default function AdminPage() {
  return (
    <>
      <PageHeader title="Staff console" />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
