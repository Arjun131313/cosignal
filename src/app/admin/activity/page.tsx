import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PAGE_SIZE, describeAction, describeReason, readBefore, targetHref } from "@/lib/activity";
import { formatDateTime } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Card, Notice, PageHeader, PageSkeleton, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Activity log" };

async function Content({ searchParams }: { searchParams: PageProps<"/admin/activity">["searchParams"] }) {
  const { supabase, ctx } = await requireMember("/admin/activity");
  if (!ctx.staffRoles.includes("admin")) return <Notice kind="warn">Only administrators can read the activity log.</Notice>;
  const sp = await searchParams;
  const before = readBefore(sp.before);
  const staffOnly = sp.who !== "everyone";
  const { data, error } = await supabase.rpc("staff_activity", { p_before: before, p_staff_only: staffOnly });
  if (error) return <Notice kind="warn">The log could not be loaded. Please try again.</Notice>;
  const rows = data.slice(0, PAGE_SIZE);
  const link = (who: boolean, from?: number) => `/admin/activity?who=${who ? "staff" : "everyone"}${from ? `&before=${from}` : ""}`;
  return (
    <div className="grid gap-5">
      <Notice>Opening this page is logged too. Nobody can change or delete an entry here. Members are not named: open a member only if you need to, because that is logged as well.</Notice>
      <nav aria-label="Whose activity" className="flex flex-wrap gap-2">
        <Link href={link(true)} aria-current={staffOnly ? "page" : undefined} className={buttonClass(staffOnly ? "primary" : "secondary")}>
          Staff only
        </Link>
        <Link href={link(false)} aria-current={staffOnly ? undefined : "page"} className={buttonClass(staffOnly ? "secondary" : "primary")}>
          Everyone
        </Link>
      </nav>
      <Card>
        {rows.length ? (
          <ol className="divide-y divide-line text-sm" aria-label="Activity, newest first">
            {rows.map((r) => {
              const href = targetHref(r.target);
              return (
                <li key={r.id} className="py-3">
                  <p>
                    <span className="font-semibold">{describeAction(r.action)}</span> <span className="text-ink-500">{formatDateTime(r.happened_at)}</span>
                  </p>
                  <p className="break-words text-ink-700">
                    By{" "}
                    {r.by_staff ? (
                      <>{r.staff_name} (staff)</>
                    ) : r.actor_id ? (
                      <Link href={`/admin/members/${r.actor_id}`} prefetch={false} className="underline">
                        a member
                      </Link>
                    ) : (
                      "the system"
                    )}
                    {href && (
                      <>
                        .{" "}
                        <Link href={href} prefetch={false} className="underline">
                          Open the {href.startsWith("/admin/members") ? "member" : "loan"}
                        </Link>
                      </>
                    )}
                  </p>
                  {describeReason(r.reason) && <p className="mt-1 whitespace-pre-line break-words text-ink-600">{describeReason(r.reason)}</p>}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-sm text-ink-500">Nothing here.</p>
        )}
      </Card>
      {data.length > PAGE_SIZE && (
        <div>
          <Link href={link(staffOnly, rows[rows.length - 1].id)} className={buttonClass("secondary")}>
            Show older entries
          </Link>
        </div>
      )}
    </div>
  );
}

export default function ActivityPage(props: PageProps<"/admin/activity">) {
  return (
    <>
      <PageHeader title="Activity log" sub="Who did what, and when. Newest first." />
      <Suspense fallback={<PageSkeleton />}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
