import "server-only";
import { cache } from "react";
import { getSession } from "./session";
import { setupProgress, setupSteps } from "./setup";

/** Reads the signed-in member's own rows and works out their set-up steps. Once per request. */
export const loadSetup = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const { supabase, ctx } = session;
  const operator = ctx.roles.includes("operator");
  const investor = ctx.roles.includes("investor");
  const [profile, company, deals, listings, preferences] = await Promise.all([
    supabase.from("profiles").select("country, location, bio").eq("id", ctx.userId).maybeSingle(),
    operator ? supabase.from("verification_checks").select("status").eq("user_id", ctx.userId).eq("kind", "company").limit(1) : null,
    operator || investor ? supabase.from("my_deals").select("status") : null,
    operator ? supabase.from("listings").select("status").eq("operator_id", ctx.userId) : null,
    investor ? supabase.from("investor_preferences").select("ref").eq("user_id", ctx.userId).maybeSingle() : null,
  ]);
  // A failed read must not look like an unfinished step.
  if (profile.error || company?.error || deals?.error || listings?.error || preferences?.error) return null;
  const steps = setupSteps({
    roles: ctx.roles,
    twoStepOn: ctx.currentLevel === "aal2",
    country: profile.data?.country ?? null,
    location: profile.data?.location ?? null,
    bio: profile.data?.bio ?? null,
    companyChecked: Boolean(company?.data?.length),
    dealStatuses: (deals?.data ?? []).map((d) => d.status),
    listingStatuses: (listings?.data ?? []).map((l) => l.status),
    preferencesSaved: Boolean(preferences?.data),
  });
  return { steps, progress: setupProgress(steps) };
});
