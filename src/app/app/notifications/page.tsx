import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { formatTime } from "@/lib/format";
import { describeNotification } from "@/lib/listings";
import { byDay } from "@/lib/notification-days";
import { requireMember } from "@/lib/session";
import { Button, Card, Notice, PageHeader, PageSkeleton, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Notifications" };

async function markRead() {
  "use server";
  const { supabase } = await requireMember("/app/notifications");
  await supabase.rpc("mark_notifications_read");
  revalidatePath("/app", "layout");
}

const SUB = "What has changed on your loans, introductions and account.";

async function Content() {
  const { supabase } = await requireMember("/app/notifications");
  const { data, error } = await supabase.from("notifications").select("kind, target_id, created_at, read_at").order("created_at", { ascending: false }).limit(100);
  if (error || !data.length)
    return (
      <>
        <PageHeader title="Notifications" sub={SUB} />
        {error ? <Notice kind="warn">Your notifications could not be loaded. Please try again.</Notice> : <Card className="text-center text-sm text-ink-700">Nothing yet. We will tell you here when something needs you.</Card>}
      </>
    );
  const rows = data.map((n, id) => ({ ...n, id, ...describeNotification(n.kind, n.target_id) }));
  // Which loan each one is about. The database returns a member's own loans only.
  const loanIds = [...new Set(rows.filter((n) => n.href?.startsWith("/app/deals/")).map((n) => n.target_id!))];
  const { data: deals } = loanIds.length ? await supabase.from("my_deals").select("id, title").in("id", loanIds) : { data: [] };
  // The same for introductions, by the project they are about. Only the two sides of one can see it.
  const { data: intros } = rows.some((n) => n.href?.startsWith("/app/introductions/")) ? await supabase.rpc("my_introductions") : { data: [] };
  const titles = new Map([...(deals ?? []).map((d) => [d.id, d.title] as const), ...(intros ?? []).map((i) => [i.id, i.listing_title] as const)]);
  const unread = rows.filter((n) => !n.read_at).length;
  return (
    <>
      <PageHeader
        title="Notifications"
        sub={SUB}
        actions={
          unread > 0 && (
            <form action={markRead}>
              <Button type="submit" variant="secondary">
                Mark all as read
              </Button>
            </form>
          )
        }
      />
      <div className="grid gap-8">
        {byDay(rows).map(({ day, items }, i) => (
          <section key={day} aria-labelledby={`day-${i}`}>
            <h2 id={`day-${i}`} className="mb-2 text-sm font-semibold text-ink-600">
              {day}
            </h2>
            <Card flush className="overflow-hidden">
              <ul className="divide-y divide-line">
                {items.map((n) => {
                  const about = n.target_id && titles.get(n.target_id);
                  return (
                    <li key={n.id} className={cx("relative flex gap-3 px-5 py-3.5 sm:px-6", n.href && "transition-colors hover:bg-paper")}>
                      <span aria-hidden="true" className={cx("mt-2 h-2 w-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-ink-900")} />
                      <div className="min-w-0 flex-1">
                        <p className={n.read_at ? "text-ink-700" : "font-semibold text-ink-900"}>
                          {!n.read_at && <span className="sr-only">New: </span>}
                          {n.href ? (
                            <Link href={n.href} className="after:absolute after:inset-0">
                              {n.text}
                            </Link>
                          ) : (
                            n.text
                          )}
                        </p>
                        {about && <p className="mt-0.5 truncate text-sm text-ink-600">{about}</p>}
                      </div>
                      <span className="num shrink-0 text-sm text-ink-500">{formatTime(n.created_at)}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        ))}
      </div>
    </>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content />
    </Suspense>
  );
}
