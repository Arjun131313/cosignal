import Link from "next/link";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { Card, SectionTitle, buttonClass } from "./ui";

/** The loan a new lender was invited to. Shown until they join it or say they do not recognise it. */
export async function LoanInvites() {
  const { supabase, ctx } = await requireMember("/app");
  if (!ctx.roles.includes("investor")) return null;
  const { data } = await supabase.rpc("my_loan_invites");
  const { data: past } = await supabase.rpc("my_past_loans");
  const unanswered = (past ?? []).filter((l) => l.my_side === "investor" && !l.my_outcome);
  const pastCard = unanswered.length > 0 && (
    <Card className="mb-6 border-ink-900">
      <SectionTitle>{unanswered.length === 1 ? "One past loan needs your answer" : `${unanswered.length} past loans need your answer`}</SectionTitle>
      <p className="text-sm text-ink-700">{unanswered[0].other_name || "An operator"} says you lent to them. Tell us whether each loan was repaid, and when.</p>
      <Link href="/app/past-loans" className={buttonClass("primary", "md", "mt-4")}>
        Answer now
      </Link>
    </Card>
  );
  if (!data?.length) return pastCard || null;
  return (
    <>
    {pastCard}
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
    </>
  );
}
