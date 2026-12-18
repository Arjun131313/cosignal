import { Notice } from "./ui";

/** Shown instead of crashing when the app has not been connected to Supabase yet. */
export function SetupNotice() {
  return (
    <div data-testid="setup-notice">
      <Notice kind="gated" title="Supabase not configured">
        <p>
          Accounts are switched off because this copy of the app is not connected to a Supabase project yet. Public pages still work.
        </p>
        <p className="mt-1 [overflow-wrap:anywhere]">
          To turn accounts on, copy <code>.env.example</code> to <code>.env.local</code> and set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, then restart the app.
        </p>
      </Notice>
    </div>
  );
}
