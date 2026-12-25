import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { formatDate } from "@/lib/format";
import { INVOICE_STATES, STATES, changesOpen, planName, pounds, whereItStands } from "@/lib/membership";
import { FOUNDING_PLACES, PLANS, TRIAL_DAYS, priceLabel } from "@/lib/pricing";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Bullets } from "@/components/info-page";
import { Button, Card, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { changeMembershipAction } from "./actions";

export const metadata: Metadata = { title: "Membership" };

const KEEPS = [
  "Every loan record, and anything late or disputed on it.",
  "Confirming steps, messages and repayments on loans you already have.",
  "Introductions you have already accepted.",
  "Downloading your data and closing your account.",
];

async function Content() {
  const { supabase, ctx } = await requireMember("/app/account/membership");
  if (!ctx.roles.includes("operator")) redirect("/app/profile");
  const [{ data, error }, { data: invoices }] = await Promise.all([supabase.rpc("my_membership"), supabase.rpc("my_invoices")]);
  const m = data?.[0];
  if (error || !m) return <Notice kind="warn">Your membership could not be loaded. Please refresh the page.</Notice>;
  // eslint-disable-next-line react-hooks/purity -- a server page, drawn once for each request
  const open = changesOpen(m, Date.now());
  const plans = PLANS.filter((p) => p.monthlyPounds > 0 && p.id !== "founding" && p.id !== m.plan);
  return (
    <div className="grid max-w-3xl gap-5">
      {!m.billing_open && (
        <Notice title="Nothing to pay">We have not started charging, and you do not need a membership to use your account today. We will tell you here before that changes, and you will never be charged without choosing a plan first.</Notice>
      )}
      {m.ref ? (
        <Card>
          <SectionTitle>{m.plan && planName(m.plan)}</SectionTitle>
          <p className="text-ink-700" data-testid="membership-now">
            {whereItStands(m)}
          </p>
          {m.next_plan && <p className="mt-2 text-ink-700">You asked to change to {planName(m.next_plan)}. That starts with your next payment.</p>}
          <p className="mt-2 text-sm text-ink-600">
            {STATES[m.state!]}. Reference {m.ref}.
          </p>
          {open.length > 0 && (
            <div className="mt-5 grid gap-4 border-t border-line pt-5">
              {open.includes("keep") && (
                <ActionForm action={changeMembershipAction} label="Keep my membership">
                  <div>
                    <Button type="submit" name="change" value="keep">
                      Keep my membership
                    </Button>
                  </div>
                </ActionForm>
              )}
              {open.includes("stay") && (
                <ActionForm action={changeMembershipAction} label="Stay on my plan">
                  <div>
                    <Button type="submit" name="change" value="stay" variant="secondary">
                      Stay on {planName(m.plan!)}
                    </Button>
                  </div>
                </ActionForm>
              )}
              {open.includes("switch") && (
                <details className="fold">
                  <summary>Change plan</summary>
                  <ActionForm action={changeMembershipAction} label="Change plan" className="mt-3 max-w-sm">
                    {m.plan === "founding" && <Notice kind="warn">If you leave the founding price you cannot come back to it.</Notice>}
                    <label className="grid gap-1.5 text-sm font-semibold">
                      New plan
                      <select name="plan" className="control">
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}, {priceLabel(p)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div>
                      <Button type="submit" name="change" value="switch" variant="secondary">
                        Change plan
                      </Button>
                    </div>
                  </ActionForm>
                </details>
              )}
              {open.includes("cancel") && (
                <details className="fold">
                  <summary>Cancel</summary>
                  <ActionForm action={changeMembershipAction} label="Cancel my membership" className="mt-3">
                    <p className="text-sm text-ink-700">
                      {m.paid_until || m.trial_ends_at ? "You keep it until the end of the time you have already paid for, or the end of your free trial." : "It ends straight away. Nothing has been charged."}
                      {m.plan === "founding" && m.paid_until && " The founding price does not come back if you join again later."}
                    </p>
                    <div>
                      <Button type="submit" name="change" value="cancel" variant="danger">
                        Cancel my membership
                      </Button>
                    </div>
                  </ActionForm>
                </details>
              )}
            </div>
          )}
        </Card>
      ) : (
        <Card>
          <SectionTitle>What it will cost</SectionTitle>
          <p className="text-ink-700">
            {m.founding_open
              ? `The first ${FOUNDING_PLACES} approved operators to start a membership pay £${PLANS.find((p) => p.id === "founding")!.monthlyPounds} a month before any VAT, for as long as they stay subscribed without a break. The first ${TRIAL_DAYS} days are free, and you can cancel at any time.`
              : "The founding places are taken, or you have had one before. The other plans are on our pricing page."}{" "}
            <Link href="/pricing" className="font-semibold underline underline-offset-4">
              See every plan
            </Link>
          </p>
          <p className="mt-3 text-sm text-ink-700">
            {m.approved ? "Your checks are finished, so you will be able to start as soon as we open this." : "We finish your checks first, so nobody pays and is then turned down."} Paying never helps you pass a check, and never changes your track record or reviews.
          </p>
        </Card>
      )}
      <Card>
        <SectionTitle>Invoices</SectionTitle>
        {invoices?.length ? (
          <table className="stack w-full text-sm">
            <thead>
              <tr className="text-left">
                <th scope="col">Invoice</th>
                <th scope="col">Date</th>
                <th scope="col">Before VAT</th>
                <th scope="col">VAT</th>
                <th scope="col">Total</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.number} className="border-t border-line">
                  <td data-label="Invoice" className="break-all py-2">
                    {i.number}
                  </td>
                  <td data-label="Date">{formatDate(i.issued_at)}</td>
                  <td data-label="Before VAT">{pounds(i.net_pence)}</td>
                  <td data-label="VAT">{pounds(i.vat_pence)}</td>
                  <td data-label="Total">{pounds(i.net_pence + i.vat_pence)}</td>
                  <td data-label="Status">{INVOICE_STATES[i.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-ink-700">None yet.</p>
        )}
        <p className="mt-3 text-sm text-ink-600">We will never hold your card or bank details. When payments open, a payment company will take them on its own page.</p>
      </Card>
      <Card>
        <SectionTitle>If a membership ends</SectionTitle>
        <p className="mb-2 text-sm text-ink-700">New investors stop being able to find you and your projects. These stay open to you:</p>
        <Bullets items={KEEPS} />
        <p className="mt-3 text-sm text-ink-700">
          A question about any of this?{" "}
          <Link href="/app/help?about=membership" className="underline underline-offset-4">
            Write to us
          </Link>
          .
        </p>
      </Card>
    </div>
  );
}

export default function MembershipPage() {
  return (
    <>
      <PageHeader title="Membership" sub="Your plan, your invoices and how to cancel." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
