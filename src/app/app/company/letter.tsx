import type { CompanyRow, MyCompanyLetterRow } from "@/lib/database.types";
import { formatAddress } from "@/lib/companies-house/map";
import { formatDate } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Field, Notice, SectionTitle } from "@/components/ui";
import { askLetterAction, enterLetterCodeAction } from "./actions";

/** Showing that you run the company: a code posted to its registered office. No documents. */
export function CompanyLetter({ company, letter }: { company: CompanyRow; letter: MyCompanyLetterRow | null }) {
  const open = letter && letter.status !== "refused" ? letter : null;
  const dead = open?.status === "posted" && (open.expired || open.tries_left === 0);
  return (
    <Card>
      <SectionTitle>Show that you run {company.name}</SectionTitle>
      {open?.status === "proven" ? (
        <p className="text-sm text-ink-700">You entered the code from our letter on {formatDate(open.proven_at)}. Your profile says so. There is nothing more to do.</p>
      ) : open?.status === "asked" ? (
        <p className="text-sm text-ink-700">
          You asked for a letter on {formatDate(open.asked_at)}. A member of staff will post it to {formatAddress(open.address)}. We will tell you in your notifications when they do.
        </p>
      ) : dead ? (
        <Notice kind="warn">
          The code in our last letter no longer works. <a href="/app/help" className="underline">Write to us</a> and we can post a new one.
        </Notice>
      ) : open?.status === "posted" ? (
        <>
          <p className="mb-3 text-sm text-ink-700">
            We prepared a letter to {formatAddress(open.address)} on {formatDate(open.posted_at)}. The code in it works for 30 days.
          </p>
          <ActionForm action={enterLetterCodeAction} label="Enter the code from the letter" className="max-w-sm">
            <input type="hidden" name="letter" value={open.id} />
            <Field label="Code from the letter" name="code" autoComplete="off" hint="12 characters, for example 1A2B-3C4D-5E6F." />
            <div>
              <Button type="submit">Enter code</Button>
            </div>
          </ActionForm>
        </>
      ) : (
        <>
          {letter?.status === "refused" && (
            <div className="mb-3">
              <Notice kind="warn" title="We could not finish your last letter">
                {letter.reason}
              </Notice>
            </div>
          )}
          <p className="mb-3 text-sm text-ink-700">
            Until you do this, your profile says you have not shown that you run the company. We post a code to its registered office, {formatAddress(company.registered_address)}, and you enter it here. The letter gives your name, so the
            company&apos;s directors know who asked. It is free, and we never ask for documents.
          </p>
          {company.status === "active" ? (
            <ActionForm action={askLetterAction} label="Ask for a letter">
              <input type="hidden" name="company" value={company.id} />
              <div>
                <Button type="submit">Ask for a letter</Button>
              </div>
            </ActionForm>
          ) : (
            <Notice>We can only write to a company that is active on the public record.</Notice>
          )}
        </>
      )}
    </Card>
  );
}
