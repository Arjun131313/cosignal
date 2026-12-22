"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { totpCodeSchema } from "@/lib/validation";
import { Button, Field, FormMessage, Notice, ScopedBadge } from "@/components/ui";
import { BackupCodes, LostPhone } from "./backup";

type Status =
  | { kind: "loading" }
  | { kind: "unavailable" }
  | { kind: "none" }
  | { kind: "enrolling"; factorId: string; qr: string; secret: string }
  | { kind: "verify"; factorId: string }
  | { kind: "on"; factorId: string };

/**
 * Two-step sign-in with an authenticator app (TOTP), using Supabase MFA:
 * enrol -> challenge -> verify. A verified factor raises the session to AAL2.
 */
export function MfaPanel({ required, next, codesLeft }: { required: boolean; next: string; codesLeft: number | null }) {
  const router = useRouter();
  const [supabase] = useState(() => createBrowserSupabase());
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [error, setError] = useState<string>();
  const [codeError, setCodeError] = useState<string[]>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return setStatus({ kind: "unavailable" });
    const [{ data: factors, error: fErr }, { data: aal }] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);
    if (fErr) return setStatus({ kind: "unavailable" });
    const verified = factors?.totp?.[0];
    if (!verified) return setStatus({ kind: "none" });
    if (aal?.currentLevel === "aal2") return setStatus({ kind: "on", factorId: verified.id });
    setStatus({ kind: "verify", factorId: verified.id });
  }, [supabase]);

  useEffect(() => {
    // Loading MFA state from Supabase on mount is the external-system sync this effect exists for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function startEnrolment() {
    if (!supabase) return;
    setBusy(true);
    setError(undefined);
    // Remove any half-finished enrolment first, so a fresh QR code is shown.
    const { data: factors } = await supabase.auth.mfa.listFactors();
    for (const f of factors?.all ?? []) {
      if (f.factor_type === "totp" && f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data, error: e } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Authenticator app ${new Date().toISOString().slice(0, 10)}` });
    setBusy(false);
    if (e || !data) return setError("We could not start set-up. Please try again.");
    setStatus({ kind: "enrolling", factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verify(formData: FormData, factorId: string, isEnrolment: boolean) {
    if (!supabase) return;
    const parsed = totpCodeSchema.safeParse({ code: String(formData.get("code") ?? "") });
    if (!parsed.success) return setCodeError(parsed.error.issues.map((i) => i.message));
    setCodeError(undefined);
    setBusy(true);
    const { error: e } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: parsed.data.code });
    setBusy(false);
    if (e) return setCodeError(["That code did not work. Codes change every 30 seconds: try the current one."]);
    await supabase.rpc("log_event", { action: isEnrolment ? "mfa.enrolled" : "mfa.verified", target: `factor:${factorId}`, reason: "totp" });
    // A full page load, not router.replace() + router.refresh(): the refresh
    // could cancel the client navigation and leave the member on this page.
    // It also makes the server read the new two-step session cookie. `next` is
    // already limited to same-site paths by safeNextPath().
    window.location.assign(next);
  }

  async function remove(factorId: string) {
    if (!supabase) return;
    setBusy(true);
    const { error: e } = await supabase.auth.mfa.unenroll({ factorId });
    setBusy(false);
    if (e) return setError("We could not turn off two-step sign-in. Please try again.");
    await supabase.rpc("log_event", { action: "mfa.removed", target: `factor:${factorId}`, reason: "member turned off optional two-step sign-in" });
    await supabase.auth.refreshSession();
    router.refresh();
    void load();
  }

  if (status.kind === "loading") return <p className="text-sm text-ink-500">Checking your two-step sign-in…</p>;
  if (status.kind === "unavailable") return <Notice kind="warn">Two-step sign-in is unavailable right now. Please try again later.</Notice>;

  return (
    <div className="grid gap-4">
      <FormMessage message={error} />
      {status.kind === "none" && (
        <>
          {required && (
            <Notice kind="gated" title="Do this first">
              Your account needs an authenticator app before anything else opens. It takes one scan and one code, then we show you the rest of your steps.
            </Notice>
          )}
          <p className="text-ink-700">Use an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password. Each sign-in will ask for a 6-digit code.</p>
          <div>
            <Button onClick={startEnrolment} disabled={busy}>
              {busy ? "Starting…" : "Set up two-step sign-in"}
            </Button>
          </div>
        </>
      )}

      {status.kind === "enrolling" && (
        <form action={(fd) => verify(fd, status.factorId, true)} noValidate className="grid gap-4" aria-label="Confirm authenticator app">
          <p className="text-ink-700">1. Scan this code with your authenticator app.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- Supabase returns the QR code as an SVG data URL */}
          <img src={status.qr} alt="QR code for your authenticator app" width={180} height={180} className="rounded-lg border border-line bg-white p-2" />
          <p className="text-sm text-ink-500">
            Cannot scan? Enter this key instead: <code className="break-all rounded bg-paper px-1">{status.secret}</code>
          </p>
          <p className="text-ink-700">2. Enter the 6-digit code it shows.</p>
          <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" errors={codeError} />
          <Button type="submit" disabled={busy}>
            {busy ? "Checking…" : "Turn on two-step sign-in"}
          </Button>
        </form>
      )}

      {status.kind === "verify" && (
        <>
        <form action={(fd) => verify(fd, status.factorId, false)} noValidate className="grid gap-4" aria-label="Enter your sign-in code">
          <p className="text-ink-700">Enter the 6-digit code from your authenticator app to finish signing in.</p>
          <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" errors={codeError} />
          <Button type="submit" disabled={busy}>
            {busy ? "Checking…" : "Continue"}
          </Button>
        </form>
        <LostPhone />
        </>
      )}

      {status.kind === "on" && (
        <>
          <ScopedBadge
            ok
            title="Two-step sign-in is on"
            detail="This session was confirmed with a code from your authenticator app."
            limit="Protects your account from password-only sign-in. It says nothing about your identity or finances."
          />
          <BackupCodes left={codesLeft} />
          {!required && (
            <div>
              <Button variant="danger" onClick={() => remove(status.factorId)} disabled={busy}>
                Turn off two-step sign-in
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
