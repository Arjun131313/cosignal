import Link from "next/link";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Card, SectionTitle, buttonClass } from "./ui";

/** The loan a new lender was invited to. Shown until they join it or say they do not recognise it. */
export async function LoanInvites() {
  const { supabase, ctx } = await requireMember("/app");
  if (!ctx.roles.includes("investor")) return null;
  const { data } = await supabase.rpc("my_loan_invites");
  if (!data?.length) return null;
  return (
    <Card className="mb-6 border-ink-900">
      <SectionTitle>{data.length === 1 ? "A loan is waiting for you" : `${data.length} loans are waiting for you`}</SectionTitle>
      <ul className="divide-y divide-line" aria-label="Loans waiting for you">
        {data.map((i) => (
          <li key={i.deal_id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-ink-900">{i.title}</p>
              <p className="text-sm text-ink-600">
                From {i.from_name || "the operator"}. Add your side by {formatDate(i.expires_at)}.
              </p>
            </div>
            <Link href={`/app/deals/invited/${i.deal_id}`} className={buttonClass("primary")}>
              Add your side<span className="sr-only"> of {i.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
