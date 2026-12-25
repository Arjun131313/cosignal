import Link from "next/link";
import type { ServerSupabase } from "@/lib/supabase/server";
import { STATUSES, VERIFICATION_PATH, type ApplicantRole } from "@/lib/verification";
import { Notice, buttonClass } from "./ui";

/** Has this member been approved in this role? The database asks the same question again before it returns anything. */
export async function isApproved(supabase: ServerSupabase, role: ApplicantRole): Promise<boolean> {
  const { data } = await supabase.rpc("my_applications");
  return Boolean(data?.some((a) => a.role === role && a.approved));
}

/**
 * What someone sees in place of a member, a development or a track record they
 * may not open. The same words whether or not it exists, so a guessed or
 * passed-on address gives nothing away.
 */
export async function MembersOnly({ supabase, role = "investor" }: { supabase: ServerSupabase; role?: ApplicantRole }) {
  const { data } = await supabase.rpc("my_applications");
  const a = data?.find((x) => x.role === role) ?? data?.[0];
  return (
    <Notice kind="gated" title="For approved members">
      <p>Investors and operators are checked before they can discover anyone new. If you already have a loan or an accepted introduction with someone, you can still open them from there.</p>
      {a && <p className="mt-2">{a.approved ? "You are approved. If someone sent you this link, ask them for a new one." : `Your application: ${STATUSES[a.status].label.toLowerCase()}.`}</p>}
      {a && !a.approved && (
        <Link href={VERIFICATION_PATH} className={buttonClass("secondary", "sm", "mt-3")}>
          Go to your checks
        </Link>
      )}
    </Notice>
  );
}
