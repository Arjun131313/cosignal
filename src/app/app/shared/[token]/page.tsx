import type { Metadata } from "next";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { isShareToken } from "@/lib/track-record";
import { MembersOnly } from "@/components/members-only";
import { SHARED_RECORD_NOTE, SharedRecord } from "@/components/shared-record";
import { Notice, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Shared track record", robots: { index: false, follow: false } };

function NotFound() {
  return (
    <Notice kind="warn" title="This link does not work">
      It may have been typed wrongly, or the operator may have turned it off. Ask them for a new link.
    </Notice>
  );
}

async function Content({ params }: { params: PageProps<"/app/shared/[token]">["params"] }) {
  const { token } = await params;
  const { supabase } = await requireMember(`/app/shared/${encodeURIComponent(token)}`);
  if (!isShareToken(token)) return <NotFound />;
  const { data: rows, error } = await supabase.rpc("track_record_for_share", { p_token: token });
  if (error || !rows)
    return (
      <div className="grid gap-4">
        <NotFound />
        <MembersOnly supabase={supabase} />
      </div>
    );
  const { data: past } = await supabase.rpc("past_loans_for_share", { p_token: token });
  const operatorId = rows[0]?.operator_id ?? past?.[0]?.operator_id;
  const [{ data: op }, { data: facts }] = operatorId
    ? await Promise.all([
        supabase.from("operator_public_profiles").select("*").eq("id", operatorId).order("company_checked_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.rpc("operator_company_facts", { p_operator_id: operatorId }),
      ])
    : [{ data: null }, { data: null }];

  return (
    <>
      <Notice title="Shared with you by the operator">{SHARED_RECORD_NOTE}</Notice>
      <SharedRecord op={op} facts={facts ?? []} rows={rows} past={past ?? []} />
    </>
  );
}

export default function SharedTrackRecordPage({ params }: PageProps<"/app/shared/[token]">) {
  return (
    <Suspense fallback={<PageSkeleton label="Loading track record" />}>
      <Content params={params} />
    </Suspense>
  );
}
