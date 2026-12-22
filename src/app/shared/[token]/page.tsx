import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { OperatorCompanyFactRow, SharedPastLoanRow, SharedTrackRecordRow } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";
import { isShareToken } from "@/lib/track-record";
import { SHARED_RECORD_NOTE, SharedRecord, type RecordOperator } from "@/components/shared-record";
import { PublicPage } from "@/components/site-chrome";
import { Notice, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Shared track record", robots: { index: false, follow: false }, referrer: "no-referrer" };

type VisitorRecord = { operator: RecordOperator; facts: OperatorCompanyFactRow[]; loans: SharedTrackRecordRow[]; past: Omit<SharedPastLoanRow, "operator_id">[] };

/** For someone with no account, such as a bank. The database answers only while this is switched on and the operator chose it for this link. */
async function Content({ params }: PageProps<"/shared/[token]">) {
  const { token } = await params;
  const supabase = isShareToken(token) ? await createClient() : null;
  if (supabase) {
    const { data: auth } = await supabase.auth.getClaims();
    if (auth?.claims?.sub) redirect(`/app/shared/${token}`);
  }
  const record = supabase ? ((await supabase.rpc("visitor_track_record", { p_token: token })).data as VisitorRecord | null) : null;
  if (!record) {
    return (
      <Notice kind="warn" title="This link does not open here">
        It may have been typed wrongly or turned off, or it may need an account. Ask the operator who sent it, or{" "}
        <Link href="/sign-in" className="underline">
          sign in
        </Link>{" "}
        if you have an account.
      </Notice>
    );
  }
  return (
    <>
      <Notice title="Shared with you by the operator">{SHARED_RECORD_NOTE} The operator can turn this link off at any time. This record is not part of the demonstration marketplace described at the top of the page.</Notice>
      <SharedRecord op={record.operator} facts={record.facts} rows={record.loans} past={record.past} />
    </>
  );
}

export default function VisitorTrackRecordPage(props: PageProps<"/shared/[token]">) {
  // The header reads the address, so the whole page waits, not only the record.
  return (
    <Suspense fallback={<PageSkeleton label="Loading track record" />}>
      <PublicPage>
        <div className="wrap py-10">
          <Content {...props} />
        </div>
      </PublicPage>
    </Suspense>
  );
}
