import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import type { MemberApplicationRow, MemberDetailsRow } from "@/lib/database.types";
import { formatDate } from "@/lib/format";
import { requireMember } from "@/lib/session";
import { CHECKS, GAPS, ROLE_CHECKS, STATUSES, VERIFICATION_PATH, applicationActions } from "@/lib/verification";
import { ActionForm } from "@/components/action-form";
import { ApplicationHistory, CheckList, StatusPill } from "@/components/check-list";
import { Button, Card, Field, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { answerApplicationAction, saveDetailsAction, submitApplicationAction } from "./actions";

export const metadata: Metadata = { title: "Your checks" };

const EVIDENCE = "Please do not send documents, bank statements or card details through this site. We look at evidence on a video call, and we never store a copy.";

function Details({ d, investor }: { d: MemberDetailsRow | null; investor: boolean }) {
  const form = (
    <ActionForm action={saveDetailsAction} label="Your details" keepValues className="gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full legal name" name="legalName" autoComplete="name" required defaultValue={d?.legal_name} hint="As it appears on your passport or driving licence." />
        <Field label="Phone number" name="phone" type="tel" autoComplete="tel" required defaultValue={d?.phone} hint="With the country code, for example +44 7700 900123." />
        <Field label="Country you live in" name="residence" autoComplete="country-name" required defaultValue={d?.residence} />
        <Field label="Home address" name="address" as="textarea" rows={3} defaultValue={d?.address} />
      </div>
      {investor && (
        <fieldset className="grid gap-3">
          <legend className="mb-1 text-sm font-semibold">Whose money would you lend?</legend>
          {(["individual", "company"] as const).map((k) => (
            <label key={k} className="flex items-center gap-2.5 text-sm">
              <input type="radio" name="lendsAs" value={k} defaultChecked={(d?.lends_as ?? "individual") === k} className="h-4 w-4 accent-ink-900" />
              {k === "individual" ? "My own" : "My company's"}
            </label>
          ))}
          <div className="max-w-xs">
            <Field label="Company number" name="companyNumber" defaultValue={d?.company_number} hint="Only if you lend through a company." />
          </div>
        </fieldset>
      )}
      <p className="text-sm text-ink-600">Only our staff see these, and each time they open them is logged. Changing something we have already checked means that check is done again.</p>
      <div>
        <Button type="submit" variant={d ? "secondary" : "primary"}>
          Save details
        </Button>
      </div>
    </ActionForm>
  );
  return (
    <Card id="details">
      <SectionTitle>Your details</SectionTitle>
      {d ? (
        <>
          <p className="text-sm text-ink-700">{`${d.legal_name}, ${d.phone}, ${d.residence}. Last changed ${formatDate(d.updated_at)}.`}</p>
          <details className="fold mt-3">
            <summary>Change your details</summary>
            <div className="mt-4">{form}</div>
          </details>
        </>
      ) : (
        form
      )}
    </Card>
  );
}

function Answer({ role, action, label, button, children }: { role: string; action: "reply" | "appeal"; label: string; button: string; children?: React.ReactNode }) {
  const id = `${action}-${role}`;
  return (
    <ActionForm action={answerApplicationAction} label={button} className="mt-5">
      <input type="hidden" name="role" value={role} />
      <input type="hidden" name="action" value={action} />
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <textarea id={id} name="body" required minLength={10} maxLength={1000} rows={4} className="control" />
      {children}
      <div>
        <Button type="submit">{button}</Button>
      </div>
    </ActionForm>
  );
}

function Application({ a, both, now }: { a: MemberApplicationRow; both: boolean; now: Date }) {
  const can = applicationActions(a, now);
  const status = STATUSES[a.status];
  const asked = can.reply ? [...a.history].reverse().find((e) => e.kind === "asked") : undefined;
  const passed = a.checks.filter((c) => c.state === "passed").length;
  return (
    <section aria-label={a.role === "investor" ? "Investor application" : "Operator application"} className="grid gap-5">
      <Card>
        <SectionTitle aside={<StatusPill status={a.status} />}>{both ? (a.role === "investor" ? "As an investor" : "As an operator") : "Where you are"}</SectionTitle>
        <p className="max-w-[65ch] text-ink-700">{status.text}</p>
        {a.approved && a.ends_at && <p className="mt-1 text-sm text-ink-600">{`Your next check runs out on ${formatDate(a.ends_at)}.`}</p>}
        {a.renewal_at && <p className="mt-1 text-sm text-ink-600">{`You asked to renew on ${formatDate(a.renewal_at)}. We will be in touch here.`}</p>}
        {a.ref && a.submitted_at && <p className="mt-3 text-sm text-ink-600">{`Reference ${a.ref}, sent ${formatDate(a.submitted_at)}.`}</p>}
        {a.reason && can.appeal && (
          <div className="mt-4 border-l-2 border-rust-600 pl-3 text-sm">
            <p className="font-semibold">Our reason</p>
            <p className="mt-1 whitespace-pre-line break-words">{a.reason}</p>
          </div>
        )}
        {a.status === "restricted" && !a.reason && <p className="mt-3 text-sm text-ink-700">A check below was not passed. If you think that is wrong, ask our staff from Help.</p>}
        {asked && (
          <div className="mt-4 border-l-2 border-amber-600 pl-3 text-sm">
            <p className="font-semibold">What we need</p>
            <p className="mt-1 whitespace-pre-line break-words">{asked.body}</p>
          </div>
        )}
        {a.gaps.length > 0 && !["suspended", "closed"].includes(a.status) && (
          <ul className="mt-5 divide-y divide-line border-t border-line" aria-label="Still to do">
            {a.gaps.map((g) => (
              <li key={g}>
                <Link href={GAPS[g]?.href ?? VERIFICATION_PATH} className="group flex items-center justify-between gap-4 py-3 font-medium text-ink-900">
                  <span className="group-hover:underline">{GAPS[g]?.label ?? g}</span>
                  <ArrowRight size={16} className="shrink-0 text-ink-500" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {can.reply && (
          <Answer role={a.role} action="reply" label="Your answer" button="Send answer">
            <p className="text-sm text-ink-600">{EVIDENCE}</p>
          </Answer>
        )}
        {(can.send || can.renew) && (
          <ActionForm action={submitApplicationAction} label={can.renew ? "Renew your checks" : "Send your application"} className="mt-5">
            <input type="hidden" name="role" value={a.role} />
            <label className="flex items-start gap-2.5 text-sm">
              <input type="checkbox" name="agree" className="mt-0.5 h-4 w-4 shrink-0 accent-ink-900" />
              My details are true and up to date, and I agree to the checks listed below.
            </label>
            <div>
              <Button type="submit">{can.renew ? "Ask to renew" : "Send application"}</Button>
            </div>
          </ActionForm>
        )}
        {can.appeal && (
          <details className="fold mt-5">
            <summary>Ask us to look again</summary>
            <Answer role={a.role} action="appeal" label="What should we look at again?" button="Ask a different person to look">
              <p className="text-sm text-ink-600">You can do this once for each decision. The person who made the first decision does not decide it again.</p>
            </Answer>
          </details>
        )}
        {can.withdraw && (
          <details className="fold mt-5">
            <summary>Withdraw this application</summary>
            <ActionForm action={answerApplicationAction} label="Withdraw this application" className="mt-3">
              <input type="hidden" name="role" value={a.role} />
              <input type="hidden" name="action" value="withdraw" />
              <p className="text-sm text-ink-700">We stop checking. You keep your account and records, and can apply again.</p>
              <div>
                <Button type="submit" variant="danger" size="sm">
                  Withdraw
                </Button>
              </div>
            </ActionForm>
          </details>
        )}
      </Card>
      <Card>
        <SectionTitle aside={<span className="num text-sm text-ink-600">{`${passed} of ${a.checks.length} passed`}</span>}>The checks</SectionTitle>
        <CheckList checks={a.checks} label="Checks" />
        <p className="mt-5 border-t border-line pt-4 text-sm text-ink-600">{EVIDENCE}</p>
      </Card>
      {a.history.length > 0 && (
        <Card>
          <details className="fold">
            <summary>What has happened so far</summary>
            <div className="mt-4">
              <ApplicationHistory events={a.history} />
            </div>
          </details>
        </Card>
      )}
    </section>
  );
}

async function Content() {
  const { supabase, ctx } = await requireMember(VERIFICATION_PATH);
  const investor = ctx.roles.includes("investor");
  const operator = ctx.roles.includes("operator");
  if (!investor && !operator) return <Notice>There are no checks for builders yet.</Notice>;
  const [{ data: open, error: openError }, { data: applications, error }, { data: details }] = await Promise.all([
    supabase.rpc("verification_open"),
    supabase.rpc("my_applications"),
    supabase.from("member_details").select("*").eq("user_id", ctx.userId).maybeSingle(),
  ]);
  if (error || openError || !applications) return <Notice kind="warn">Your checks could not be loaded. Please refresh the page.</Notice>;
  if (!open)
    return (
      <div className="grid gap-5">
        <Notice kind="gated" title="Checks have not opened yet">
          <p>We will ask for your legal name, phone number and address only once our privacy notice is published. There is nothing to do now, and your loan records work as normal.</p>
        </Notice>
        {(["investor", "operator"] as const)
          .filter((r) => ctx.roles.includes(r))
          .map((r) => (
            <Card key={r}>
              <SectionTitle>{`What we will check for ${r === "investor" ? "an investor" : "an operator"}`}</SectionTitle>
              <ul className="grid gap-3 text-sm">
                {ROLE_CHECKS[r].map((k) => (
                  <li key={k}>
                    <span className="font-semibold text-ink-900">{CHECKS[k].label}.</span> {CHECKS[k].why}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
      </div>
    );
  const now = new Date();
  const needsDetails = applications.some((a) => a.gaps.includes("details"));
  const form = <Details d={details} investor={investor} />;
  return (
    <div className="grid max-w-3xl gap-5">
      {ctx.roles.length > 0 && !applications.some((a) => a.approved) && (
        <p className="max-w-[65ch] text-ink-700">
          {investor && !operator
            ? "Once you are approved you can discover operators and developments, when discovery opens. Until then you see only the people you already have a loan with."
            : "Once you are approved, investors we have also approved can discover you, when discovery opens. Until then only people you already have a loan with can see your profile."}
        </p>
      )}
      {needsDetails && form}
      {applications.map((a) => (
        <Application key={a.role} a={a} both={applications.length > 1} now={now} />
      ))}
      {!needsDetails && form}
      <p className="text-sm text-ink-600">
        Something wrong?{" "}
        <Link href="/app/help" className="underline underline-offset-4">
          Ask our staff
        </Link>
        .
      </p>
    </div>
  );
}

export default function VerificationPage() {
  return (
    <>
      <PageHeader title="Your checks" sub="Investors and operators are checked before they can discover anyone new. Approval is not a recommendation, a credit check or a guarantee." />
      <Suspense fallback={<PageSkeleton label="Loading your checks" />}>
        <Content />
      </Suspense>
    </>
  );
}
