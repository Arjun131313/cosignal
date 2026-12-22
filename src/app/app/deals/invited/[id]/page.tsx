import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { RECORD_ONLY_NOTE } from "@/components/deal-ui";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { declineLoanInviteAction } from "../../actions";
import { JoinInvitedForm } from "../../forms";

export const metadata: Metadata = { title: "Add your side of a loan" };

async function Content({ params, searchParams }: PageProps<"/app/deals/invited/[id]">) {
  const { id } = await params;
  const { problem } = await searchParams;
  const { supabase } = await requireMember(`/app/deals/invited/${encodeURIComponent(id)}`);
  const { data } = await supabase.rpc("my_loan_invites");
  const invite = data?.find((i) => i.deal_id === id);
  if (!invite) notFound();
  const from = invite.from_name || "The operator";
  return (
    <>
      <PageHeader title={invite.title} sub={`${from} says you made this loan. Enter the terms as you understand them. You will see theirs once yours are recorded.`} />
      <div className="grid gap-4">
        {problem && <Notice kind="warn">That was not saved. The loan is still waiting for you, so please try again.</Notice>}
        <Notice>{RECORD_ONLY_NOTE}</Notice>
        <Card>
          <JoinInvitedForm dealId={id} />
        </Card>
        <Card>
          <h2 className="font-semibold text-ink-900">Not your loan?</h2>
          <p className="mt-1 text-sm text-ink-700">If you do not recognise it, say so. The record is withdrawn, and {from} will see that it was. Your account stays open.</p>
          <form action={declineLoanInviteAction} className="mt-3">
            <input type="hidden" name="dealId" value={id} />
            <Button type="submit" variant="danger" size="sm">
              I do not recognise this loan
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}

export default function InvitedDealPage(props: PageProps<"/app/deals/invited/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
