import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import type { RegisteredAddress } from "@/lib/database.types";
import { siteUrl } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";
import { refuseLetterAction } from "./actions";
import { LetterToPrint } from "./letter";

export const metadata: Metadata = { title: "Company letters" };

const lines = (a: RegisteredAddress) => [[a.premises, a.address_line_1].filter(Boolean).join(" "), a.address_line_2, a.locality, a.region, a.postal_code, a.country].filter((x): x is string => Boolean(x));

async function Content() {
  const { supabase } = await requireMember("/admin/companies");
  const { data, error } = await supabase.rpc("company_letter_queue");
  if (error) return <Notice kind="warn">The letters could not be loaded.</Notice>;
  if (!data.length) return <Card className="text-center text-sm text-ink-700">No letters to write.</Card>;
  const today = formatDate(new Date().toISOString());
  return (
    <div className="grid gap-5">
      {/* A director who gets a letter is told to write to us, and visitors cannot do that yet (contact_form_open). */}
      <Notice kind="warn" title="Not ready for real companies yet">
        Before the first real letter, add our postal address to it and open the contact form to visitors, so a director who does not know the operator can reach us.
      </Notice>
      <Notice>Post each letter to the address shown, which comes from the public record. Never give the code to anyone by phone, email or message: the letter is the check.</Notice>
      {data.map((r) => (
        <Card key={r.id}>
          <h2 className="font-semibold">
            {r.company_name} ({r.company_number})
          </h2>
          <p className="mb-3 mt-1 text-sm text-ink-700">
            Asked for by{" "}
            <Link href={`/admin/members/${r.member_id}`} className="underline underline-offset-4">
              {r.member_name || "a member with no name"}
            </Link>{" "}
            on {formatDate(r.asked_at)}. {r.director_match ? "A current director has a matching name." : "No current director has a matching name."}{" "}
            {r.posted_at && `Letter written on ${formatDate(r.posted_at)}. ${r.expired ? "Its code has run out." : r.out_of_tries ? "Its code stopped after 5 wrong tries." : "Waiting for them to enter the code."}`}
          </p>
          {r.company_source === "fixture" && (
            <div className="mb-3">
              <Notice kind="gated">A made-up test company. Do not post this letter.</Notice>
            </div>
          )}
          <LetterToPrint id={r.id} again={r.status === "posted"} member={r.member_name || "A member"} company={r.company_name} number={r.company_number} address={lines(r.address)} today={today} site={siteUrl()} />
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-semibold text-ink-700">Do not write, or stop waiting</summary>
            <ActionForm action={refuseLetterAction} label={`Stop the letter to ${r.company_name}`} className="mt-3 max-w-xl">
              <input type="hidden" name="id" value={r.id} />
              <label htmlFor={`why-${r.id}`} className="font-semibold">
                Why? The operator sees this.
              </label>
              <input id={`why-${r.id}`} name="reason" maxLength={500} className="rounded-lg border border-ink-200 bg-white px-3 py-2" />
              <div>
                <Button type="submit" variant="danger" size="sm">
                  Stop this letter
                </Button>
              </div>
            </ActionForm>
          </details>
        </Card>
      ))}
    </div>
  );
}

export default function CompanyLettersPage() {
  return (
    <>
      <PageHeader title="Company letters" sub="A code posted to the registered office lets an operator show they run a company." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
