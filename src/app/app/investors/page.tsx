import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { IntroductionsOff } from "@/components/introductions-off";
import { MembersOnly, isApproved } from "@/components/members-only";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { inviteInvestorAction } from "../introductions/actions";

export const metadata: Metadata = { title: "Find investors" };

async function Content() {
  const { supabase, ctx } = await requireMember("/app/investors");
  if (!ctx.roles.includes("operator")) return <Notice kind="warn">This page is for operators.</Notice>;
  const { data: access } = await supabase.rpc("my_feature_access");
  if (!access?.[0]?.introductions) return <IntroductionsOff />;
  if (!(await isApproved(supabase, "operator"))) return <MembersOnly supabase={supabase} role="operator" />;
  const [{ data: investors, error }, { data: listings }] = await Promise.all([
    supabase.rpc("findable_investors"),
    supabase.from("listings").select("id, title").eq("operator_id", ctx.userId).eq("status", "published").order("title"),
  ]);
  return (
    <div className="grid gap-4">
      {access[0].sandbox && <Notice title="Test login">Every investor here is another test login. They are made up.</Notice>}
      <p className="text-sm">
        <Link href="/app/contacts" className="underline underline-offset-4">
          Investors you are already dealing with, and your notes
        </Link>
      </p>
      <Notice>These investors chose to be found. You see what they look for, not who they are or how much they might lend. An identity check is not a check of their money.</Notice>
      {!listings?.length && (
        <Notice kind="warn">
          You need a published listing before you can ask for an introduction.{" "}
          <Link href="/app/listings" className="underline">
            Go to your listings
          </Link>
          .
        </Notice>
      )}
      {error ? (
        <Notice kind="warn">Investors could not be loaded. Please try again.</Notice>
      ) : investors?.length ? (
        <ul className="grid gap-4" aria-label="Investors">
          {investors.map((v) => (
            <li key={v.ref}>
              <Card>
                <h2 className="text-lg font-semibold">Investor {v.ref}</h2>
                <dl className="mt-2 grid gap-1 text-sm">
                  <div>
                    <dt className="inline text-ink-500">Projects: </dt>
                    <dd className="inline">{v.strategies.join(", ") || "Not stated"}</dd>
                  </div>
                  <div>
                    <dt className="inline text-ink-500">Regions: </dt>
                    <dd className="inline">{v.regions.join(", ") || "Not stated"}</dd>
                  </div>
                  <div>
                    <dt className="inline text-ink-500">Loan length: </dt>
                    <dd className="inline">
                      {v.months_min} to {v.months_max} months
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-ink-500">Identity check: </dt>
                    <dd className="inline">{v.identity_checked_at ? `passed ${formatDate(v.identity_checked_at)}` : "none on record"}</dd>
                  </div>
                </dl>
                {Boolean(listings?.length) && (
                  <details className="fold mt-4">
                    <summary>Ask for an introduction</summary>
                    <ActionForm action={inviteInvestorAction} label={`Ask ${v.ref} for an introduction`} className="mt-3 max-w-xl">
                      <input type="hidden" name="ref" value={v.ref} />
                      <label className="grid gap-1.5 text-sm font-semibold">
                        About which listing
                        <select name="listingId" className="control">
                          {listings!.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="grid gap-1.5 text-sm font-semibold">
                        Your note
                        <textarea name="note" required minLength={10} maxLength={1000} rows={3} className="control" />
                      </label>
                      <p className="text-sm text-ink-500">Do not promise a rate or a return. If they decline, you cannot ask again about this listing.</p>
                      <div>
                        <Button type="submit">Ask</Button>
                      </div>
                    </ActionForm>
                  </details>
                )}
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Card className="text-center text-sm text-ink-700">No investors have chosen to be found yet.</Card>
      )}
    </div>
  );
}

export default function InvestorsPage() {
  return (
    <>
      <PageHeader title="Find investors" sub="Investors who have chosen to hear from operators, shown by reference only." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
