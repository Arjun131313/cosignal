import type { Metadata } from "next";
import { Suspense } from "react";
import { DATA_PATH } from "@/lib/access";
import { BRAND } from "@/lib/brand";
import { NOT_IN_COPY } from "@/lib/data-export";
import { requireMember } from "@/lib/session";
import { Bullets } from "@/components/info-page";
import { Card, Notice, PageHeader, PageSkeleton, SectionTitle, buttonClass } from "@/components/ui";
import { CloseAccountForm } from "./form";

export const metadata: Metadata = { title: "Your data" };

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

async function Content() {
  const { supabase } = await requireMember(DATA_PATH);
  const { data } = await supabase.rpc("closing_summary");
  const s = data?.[0];
  return (
    <div className="grid gap-5">
      <Card>
        <SectionTitle>Download a copy</SectionTitle>
        <p className="text-sm text-ink-700">
          Your profile, loan records, messages, listings, introductions and the log of your actions. The file has private details about you and the people you deal with, so keep it somewhere private.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={`${DATA_PATH}/download`} download className={buttonClass("secondary")}>
            Download to read
          </a>
          <a href={`${DATA_PATH}/download?format=json`} download className={buttonClass("secondary")}>
            Download for another service (JSON)
          </a>
        </div>
        <details className="mt-4 text-sm text-ink-700">
          <summary className="cursor-pointer font-semibold text-sky-700 hover:underline">What is not in the copy</summary>
          <div className="mt-2">
            <Bullets items={NOT_IN_COPY} />
          </div>
        </details>
      </Card>

      <Card>
        <SectionTitle>Close your account</SectionTitle>
        {s ? (
          <div className="grid gap-4 text-sm text-ink-700">
            <p>This happens straight away and cannot be undone. Download your copy first.</p>
            {s.open_loans > 0 && (
              <Notice kind="warn" title={`${count(s.open_loans, "loan")} not yet confirmed as repaid by both of you`}>
                Once your account is closed you cannot confirm anything, so a loan you have settled can stay on record as not repaid. Confirm it first if you can. Closing your account does not change what either of you owes.
              </Notice>
            )}
            <div>
              <p className="mb-1.5 font-semibold text-ink-900">Deleted</p>
              <Bullets
                items={[
                  "Your name, town, bio, email address, password and two-step sign-in.",
                  "Your company link, check results, preferences, notifications and track record links.",
                  ...(s.unaccepted_records ? [`${count(s.unaccepted_records, "loan record")} nobody else joined.`] : []),
                  ...(s.listings ? [`Your ${count(s.listings, "listing")} and ${count(s.files, "file")}. If someone has an introduction about a listing, they keep its title and figures, without your name.`] : []),
                ]}
              />
            </div>
            <div>
              <p className="mb-1.5 font-semibold text-ink-900">Kept</p>
              <Bullets
                items={[
                  s.loan_records
                    ? `${count(s.loan_records, "loan record")} you share with someone else, with the terms, milestones, delays, disputes, updates, reviews and messages. It is their record too. It shows “Former member” in place of your name, though anything typed into a note or message stays as written.`
                    : "Loan records you share with someone else. You have none.",
                  ...(s.introductions ? [`Messages in your ${count(s.introductions, "introduction")}, for the other person. Open introductions end.`] : []),
                  `The log of actions on your account, without your name, so ${BRAND} can answer questions about what happened.`,
                  "The security log of the service that runs our sign-in, which can include your name and email address.",
                  ...(s.loan_records ? ["The number of any company you linked as an operator, so the same company cannot start again with a clean record."] : []),
                ]}
              />
            </div>
            <p>We tell the other side of each loan that the account was closed.</p>
            <CloseAccountForm />
          </div>
        ) : (
          <Notice kind="warn">We could not load this just now. Please try again in a few minutes.</Notice>
        )}
      </Card>
    </div>
  );
}

export default function DataPage() {
  return (
    <>
      <PageHeader title="Your data" sub="Download a copy of what we hold about you, or close your account." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
