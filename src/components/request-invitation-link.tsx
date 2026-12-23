import Link from "next/link";
import { Suspense } from "react";
import { invitationRequestsOpen } from "@/lib/invitation-requests-open";
import { buttonClass } from "@/components/ui";

async function OpenLink({ closed }: { closed: React.ReactNode }) {
  if (!(await invitationRequestsOpen())) return closed;
  return (
    <Link href="/request-invitation" className={buttonClass("secondary", "md")}>
      Request an invitation
    </Link>
  );
}

/** The way to ask for a code. Shows `closed` while requests are switched off. */
export function RequestInvitationLink({ closed = null }: { closed?: React.ReactNode }) {
  return (
    <Suspense fallback={closed}>
      <OpenLink closed={closed} />
    </Suspense>
  );
}
