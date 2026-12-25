"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { MemberRole } from "@/lib/database.types";
import { MEMBER_ROLES, ROLE_LABELS } from "@/lib/roles";
import type { FormState } from "@/lib/validation";
import { UnsavedGuard } from "@/components/unsaved-guard";
import { Button, Field, FormMessage } from "@/components/ui";
import { saveProfileAction, saveRolesAction } from "./actions";

const initial: FormState = {};

export function RolesForm({ current }: { current: MemberRole[] }) {
  const [state, action, pending] = useActionState(saveRolesAction, initial);
  const router = useRouter();
  useEffect(() => {
    if (state.ok && state.redirectTo) router.replace(state.redirectTo);
  }, [state, router]);
  return (
    <form action={action} className="grid gap-4" aria-label="Choose your roles">
      <FormMessage ok={state.ok} message={state.message} />
      <fieldset className="grid gap-3">
        <legend className="mb-2 text-sm font-medium">I use this as (choose one or more)</legend>
        {MEMBER_ROLES.map((r) => (
          <label key={r} className="flex items-start gap-3 rounded-lg border border-line bg-white p-4 text-sm has-[:checked]:border-ink-900">
            <input type="checkbox" name="roles" value={r} defaultChecked={current.includes(r)} className="mt-1" />
            <span>
              <span className="font-semibold">{ROLE_LABELS[r].label}</span>
              <span className="block text-ink-700">{ROLE_LABELS[r].description}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save and continue"}
      </Button>
    </form>
  );
}

export function ProfileForm({ defaults }: { defaults: { fullName: string; country: string; location: string; bio: string } }) {
  const [state, action, pending] = useActionState(saveProfileAction, initial);
  const v = state.values ?? defaults;
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} noValidate className="grid gap-4" aria-label="Edit profile">
      <UnsavedGuard unsaved={Boolean(state.values) && !state.ok} />
      <FormMessage ok={state.ok} message={state.message} />
      <Field label="Full name" name="fullName" autoComplete="name" defaultValue={v.fullName} errors={e.fullName} hint="If you change this, the other side of each of your loans is told and can see the earlier name." />
      <Field label="Country" name="country" autoComplete="country-name" defaultValue={v.country} errors={e.country} hint="For example, United Kingdom." />
      <Field label="Town or city" name="location" autoComplete="address-level2" defaultValue={v.location} errors={e.location} />
      <Field label="About you" name="bio" as="textarea" rows={5} defaultValue={v.bio} errors={e.bio} hint="If you are an operator, approved investors and people you deal with see this. Do not include return claims or contact details." />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
