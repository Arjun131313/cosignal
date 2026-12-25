import type { Metadata } from "next";
import Link from "next/link";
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
  const { supabase, ctx } = await requireMember(DATA_PATH);
  const { data } = await supabase.rpc("closing_summary");
  const s = data?.[0];
  return (
    <div className="grid gap-5">
      <Card>
        <SectionTitle>Download a copy</SectionTitle>
        <p className="text-sm text-ink-700">
          Your profile, loan records, past loans, properties, budget figures, messages, past projects, listings, introductions, sign-ins, membership and the log of your actions. The file has private details about you and the people you deal with, so keep it somewhere private.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={`${DATA_PATH}/download`} download className={buttonClass("secondary")}>
            Download to read
          </a>
          <a href={`${DATA_PATH}/download?format=json`} download className={buttonClass("secondary")}>
            Download for another service (JSON)
          </a>
        </div>
        <details className="fold mt-4 text-sm text-ink-700">
          <summary>What is not in the copy</summary>
          <div className="mt-2">
            <Bullets items={NOT_IN_COPY} />
          </div>
        </details>
      </Card>

      <Card>
        <SectionTitle>Something wrong?</SectionTitle>
        <p className="mb-4 text-sm text-ink-700">
          You can change your own{" "}
          <Link href="/app/profile" className="underline underline-offset-4">
            profile
          </Link>{" "}
          at any time. For anything else we hold about you, tell us what is wrong and what it should say. If we cannot change it, we will tell you why: a loan record belongs to both sides, so we never rewrite what either of you recorded.
        </p>
        <Link href="/app/help?about=correction" className={buttonClass("secondary")}>
          Ask us to correct something
        </Link>
      </Card>

      <Card>
        <SectionTitle>Close your account</SectionTitle>
        {s ? (
          <details className="fold text-sm text-ink-700">
            <summary>See what is deleted, what is kept, and close it</summary>
          <div className="mt-4 grid gap-4">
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
                  "Your name, any earlier names we kept for your loans, country, town, bio, email address, password, two-step sign-in and backup codes.",
                  "Your applications, the results of your checks, and the legal name, phone number and address you gave for them.",
                  "Questions you sent our staff, and the answers.",
                  "The list of devices you signed in from.",
                  ...(ctx.roles.includes("operator") ? ["A membership you chose but never started."] : []),
                  "Your company link, business details, check results, preferences, answers about yourself as an investor, notifications, email choices, the record of emails we sent you, track record links and any loan invitation still waiting for you.",
                  "Projects, operators and searches you saved, your shortlists and notes, and the projects you opened recently.",
                  "Which conversations you pinned, put away or muted, the papers and checklist items you marked, what you chose to show operators with a request, and any block between you and another member.",
                  "If you are an operator, your list of investors with its notes and tasks. If you are an investor, any operator's private notes about you.",
                  "Your private list of payments received, your notes of who you lent to and your labels for each loan.",
                  "Your past projects and their photos.",
                  "The pictures on your profile and listings, and the addresses you chose for your profile.",
                  "The names and towns of your properties, and the lists of loans on them.",
                  "Past loans you added for a lender who has not answered any of them, and your private notes of who each lender is.",
                  "Messages you sent us through the contact form, answered or not.",
                  "Your place on our email list, if you are on it.",
                  ...(s.unaccepted_records ? [`${count(s.unaccepted_records, "loan record")} nobody else joined.`] : []),
                  ...(s.listings ? [`Your ${count(s.listings, "listing")} and ${count(s.files, "file")}. If someone has an introduction about a listing, its title, town, property details, figures and history are kept for them, without your name.`] : []),
                ]}
              />
            </div>
            <div>
              <p className="mb-1.5 font-semibold text-ink-900">Kept</p>
              <Bullets
                items={[
                  s.loan_records
                    ? `${count(s.loan_records, "loan record")} you share with someone else, with the terms, steps, delays, disputes, updates, monthly updates, repayment plans, requests for more time, what secures them, reviews and messages. It is their record too. It shows “Former member” in place of your name, though anything typed into a note or message stays as written.`
                    : "Loan records you share with someone else. You have none.",
                  "Past loans you added or were asked about, if the lender answered at least one: that whole group, with every answer. Your name is not shown, but loan names stay as typed.",
                  "Budget figures and photos you sent with a loan update, on the loans they were sent to, and our record of which loans were sent the same update. Lenders are not shown that record.",
                  ...(s.introductions ? [`Messages in your ${count(s.introductions, "introduction")}, for the other person. Open introductions end. The dates, stages, meetings and which papers were opened stay with them, and anything typed in a message or a meeting stays as written.`] : []),
                  `The log of actions on your account, so ${BRAND} can answer questions about what happened. It does not show your name, but it keeps the number of any company you checked and any reason staff typed.`,
                  "Reports you made or that were made about you, including words quoted in them, and our staff's notes on reports and loan checks. Your name is taken off the reports you made, but anything typed stays as written.",
                  "Any complaint you made and our answer, with your name taken off. Anything typed stays as written.",
                  ...(ctx.roles.includes("operator") ? ["Your membership, if you paid for one, and its invoices, because tax rules say how long we must keep them. It ends when you close your account. A free trial you never paid for is deleted once our payment company confirms it has stopped."] : []),
                  "The security log of the service that runs our sign-in, which can include your name, email address and internet address.",
                  ...(s.loan_records && ctx.roles.includes("operator") ? ["The name and number of any company you linked, and whether it had insolvency history, so another account cannot link it without a staff check.", "Changes we noticed on your company's Companies House record, for the people who lent to you. They hold the company number but no names."] : []),
                ]}
              />
            </div>
            <p>We have not yet set how long we keep these. Until we do, they have no end date.</p>
            <p>We tell the other side of each loan that the account was closed.</p>
            <CloseAccountForm />
          </div>
          </details>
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
