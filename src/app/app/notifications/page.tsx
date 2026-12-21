import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { formatDateTime } from "@/lib/format";
import { describeNotification } from "@/lib/listings";
import { requireMember } from "@/lib/session";
import { Button, Card, Notice, PageHeader, PageSkeleton, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Notifications" };

async function markRead() {
  "use server";
  const { supabase } = await requireMember("/app/notifications");
  await supabase.rpc("mark_notifications_read");
  revalidatePath("/app", "layout");
}

async function Content() {
  const { supabase } = await requireMember("/app/notifications");
  const { data, error } = await supabase.from("notifications").select("*").order("id", { ascending: false }).limit(100);
  if (error) return <Notice kind="warn">Your notifications could not be loaded. Please try again.</Notice>;
  if (!data.length) return <Card className="text-center text-sm text-ink-700">Nothing yet. We will tell you here when something needs you.</Card>;
  return (
    <div className="grid gap-4">
      {data.some((n) => !n.read_at) && (
        <form action={markRead}>
          <Button type="submit" variant="secondary" size="sm">
            Mark all as read
          </Button>
        </form>
      )}
      <Card>
        <ul className="divide-y divide-line">
          {data.map((n) => {
            const d = describeNotification(n.kind, n.target_id);
            return (
              <li key={n.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 first:pt-0 last:pb-0">
                <span className={cx(!n.read_at && "font-semibold")}>
                  {!n.read_at && <span className="sr-only">New: </span>}
                  {d.href ? (
                    <Link href={d.href} className="underline underline-offset-4">
                      {d.text}
                    </Link>
                  ) : (
                    d.text
                  )}
                </span>
                <span className="text-sm text-ink-500">{formatDateTime(n.created_at)}</span>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <>
      <PageHeader title="Notifications" />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
