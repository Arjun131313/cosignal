import Link from "next/link";
import { formatDate, formatDateTime } from "@/lib/format";
import type { ServerSupabase } from "@/lib/supabase/server";
import { ActionForm } from "@/components/action-form";
import { Button, Card, Notice, SectionTitle, buttonClass } from "@/components/ui";
import { signOutDeviceAction, signOutEverywhereAction, signOutOthersAction } from "./actions";

/** Where this member is signed in, when they signed in lately, and what to do if one was not them. */
export async function Devices({ supabase, staff }: { supabase: ServerSupabase; staff: boolean }) {
  const { data, error } = await supabase.rpc("my_sign_ins");
  if (error) return <Notice kind="warn">The list of devices could not be loaded. Please refresh the page.</Notice>;
  const open = data.filter((d) => d.open);
  const past = data.filter((d) => !d.open);
  return (
    <>
      <Card>
        <SectionTitle>Where you are signed in</SectionTitle>
        <ul className="divide-y divide-line" aria-label="Where you are signed in">
          {open.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
              <div>
                <p className="font-medium text-ink-900">
                  {d.device}
                  {d.this_one && <span className="font-normal text-ink-600"> (this device)</span>}
                </p>
                <p className="text-sm text-ink-600">
                  Signed in {formatDateTime(d.signed_in_at)}
                  {d.last_used_at && !d.this_one && `. Last used ${formatDate(d.last_used_at)}`}
                </p>
              </div>
              {!d.this_one && (
                <ActionForm action={signOutDeviceAction} label={`Sign out ${d.device}, signed in ${formatDateTime(d.signed_in_at)}`}>
                  <input type="hidden" name="id" value={d.id} />
                  <Button type="submit" size="sm" variant="secondary">
                    Sign out
                  </Button>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-start gap-3 border-t border-line pt-4">
          {open.length > 1 && (
            <ActionForm action={signOutOthersAction} label="Sign out everywhere else">
              <Button type="submit" variant="secondary">
                Sign out everywhere else
              </Button>
            </ActionForm>
          )}
          <ActionForm action={signOutEverywhereAction} label="Sign out everywhere">
            <Button type="submit" variant="secondary">
              Sign out everywhere, including here
            </Button>
          </ActionForm>
        </div>
        <p className="mt-3 text-sm text-ink-600">We go by what each browser says about itself, so treat the names as a guide. This list has no places or internet addresses. The service that runs our sign-in keeps its own security log, which can.</p>
        {past.length > 0 && (
          <details className="fold mt-4 text-sm text-ink-700">
            <summary>Sign-ins in the last 90 days that have ended</summary>
            <ul className="mt-2 grid gap-1.5">
              {past.map((d) => (
                <li key={d.id}>
                  {d.device}, {formatDateTime(d.signed_in_at)}
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>
      {!staff && (
        <Card>
          <SectionTitle>See something you do not recognise?</SectionTitle>
          <ol className="mb-4 list-decimal space-y-1.5 pl-5 text-sm text-ink-700">
            <li>Sign out everywhere else, using the button above.</li>
            <li>Change your password. If you use the same one on other sites, change it there too.</li>
            <li>Tell us, so we can look for anything else that was changed.</li>
          </ol>
          <Link href="/app/help?about=security" className={buttonClass("secondary")}>
            Tell our staff
          </Link>
        </Card>
      )}
    </>
  );
}
