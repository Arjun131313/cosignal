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
  const [profile, company, business, projects, questions, deals, listings, preferences, checksOpen, applications] = await Promise.all([
    supabase.from("profiles").select("country, location, bio").eq("id", ctx.userId).maybeSingle(),
    operator ? supabase.from("verification_checks").select("status").eq("user_id", ctx.userId).eq("kind", "company").limit(1) : null,
    operator ? supabase.from("operator_businesses").select("business_type").eq("user_id", ctx.userId).maybeSingle() : null,
    operator ? supabase.from("past_projects").select("id", { count: "exact", head: true }).eq("operator_id", ctx.userId).eq("status", "added") : null,
    investor ? supabase.from("investor_profiles").select("risks_read_at").eq("user_id", ctx.userId).maybeSingle() : null,
    operator || investor ? supabase.from("my_deals").select("status") : null,
    operator ? supabase.from("listings").select("status").eq("operator_id", ctx.userId) : null,
    investor ? supabase.from("investor_preferences").select("ref").eq("user_id", ctx.userId).maybeSingle() : null,
    supabase.rpc("verification_open"),
    supabase.rpc("my_applications"),
  ]);
  // A failed read must not look like an unfinished step.
  if (profile.error || company?.error || business?.error || projects?.error || questions?.error || deals?.error || listings?.error || preferences?.error || checksOpen.error || applications.error) return null;
  const steps = setupSteps({
    roles: ctx.roles,
    twoStepOn: ctx.currentLevel === "aal2",
    country: profile.data?.country ?? null,
    location: profile.data?.location ?? null,
    bio: profile.data?.bio ?? null,
    companyChecked: Boolean(company?.data?.length),
    noCompanyToCheck: Boolean(business?.data && business.data.business_type !== "limited_company"),
    projectsAdded: projects?.count ?? 0,
    questionsAnswered: Boolean(questions?.data),
    dealStatuses: (deals?.data ?? []).map((d) => d.status),
    listingStatuses: (listings?.data ?? []).map((l) => l.status),
    preferencesSaved: Boolean(preferences?.data),
    checksOpen: Boolean(checksOpen.data),
    applied: (applications.data ?? []).every((a) => a.application_id && a.status !== "withdrawn"),
  });
  return { steps, progress: setupProgress(steps) };
});
