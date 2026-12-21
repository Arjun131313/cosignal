"use server";

import { revalidatePath } from "next/cache";
import { checkStatusFor, expiryFrom, mapCompaniesHouse } from "@/lib/companies-house/map";
import { CompaniesHouseUnavailableError, CompanyNotFoundError, fetchCompanyBundle } from "@/lib/companies-house/client";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { companyNumberSchema, fieldErrorsFrom, type FormState } from "@/lib/validation";

/**
 * Reads a company from Companies House (or the fictional fixtures), saves the
 * result and records a verification check. Results are written with the
 * service-role client so a member cannot write their own check results.
 */
export async function checkCompanyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, ctx } = await requireMember("/app/company");
  if (!ctx.roles.includes("operator")) return { ok: false, message: "Only operators can check a company." };

  const raw = { companyNumber: String(formData.get("companyNumber") ?? "") };
  const parsed = companyNumberSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted field.", fieldErrors: fieldErrorsFrom(parsed.error), values: raw };
  const companyNumber = parsed.data.companyNumber;

  const admin = createAdminClient();
  if (!admin) return { ok: false, message: "Company checks are not set up on this server yet (the server key is missing).", values: raw };

  let result;
  try {
    result = await fetchCompanyBundle(companyNumber);
  } catch (e) {
    if (e instanceof CompanyNotFoundError) {
      return { ok: false, message: `We could not find a company with number ${companyNumber}.`, fieldErrors: { companyNumber: ["No company found with this number."] }, values: raw };
    }
    if (e instanceof CompaniesHouseUnavailableError) return { ok: false, message: "Companies House did not respond. Please try again later.", values: raw };
    throw e;
  }

  const checkedAt = new Date().toISOString();
  const source = result.mode === "live" ? "companies_house" : "fixture";
  const mapped = mapCompaniesHouse(result.bundle, { ownerId: ctx.userId, ownerName: ctx.fullName, source, checkedAt });

  // company_number is unique across the platform: one member per company.
  const existing = await admin.from("companies").select("id, owner_id").eq("company_number", mapped.company.company_number).maybeSingle();
  if (existing.error) return { ok: false, message: "We could not save the result. Please try again.", values: raw };
  if (existing.data && existing.data.owner_id !== ctx.userId) {
    await supabase.rpc("log_event", { action: "company.check_blocked", target: `company:${mapped.company.company_number}`, reason: "company already linked to another member" });
    return {
      ok: false,
      message: "This company is already linked to another member. If you are a director, contact us and a member of staff will look into it.",
      values: raw,
    };
  }

  let companyId = existing.data?.id;
  if (companyId) {
    const { error } = await admin.from("companies").update(mapped.company).eq("id", companyId);
    if (error) return { ok: false, message: "We could not save the result. Please try again.", values: raw };
    await admin.from("company_officers").delete().eq("company_id", companyId);
  } else {
    const { data, error } = await admin.from("companies").insert(mapped.company).select("id").single();
    // The database refuses a company that left another account with loan records on it.
    if (error?.code === "42501") {
      await supabase.rpc("log_event", { action: "company.check_blocked", target: `company:${mapped.company.company_number}`, reason: "company was linked to another account with loan records" });
      return { ok: false, message: "This company was linked to another account before. A member of staff needs to look into it before you can link it, so please contact us.", values: raw };
    }
    if (error || !data) return { ok: false, message: "We could not save the result. Please try again.", values: raw };
    companyId = data.id;
  }
  if (mapped.officers.length) {
    const { error } = await admin.from("company_officers").insert(mapped.officers.map((o) => ({ ...o, company_id: companyId! })));
    if (error) return { ok: false, message: "We saved the company but not its officers. Please run the check again.", values: raw };
  }

  const { error: checkError } = await admin.from("verification_checks").insert({
    user_id: ctx.userId,
    kind: "company",
    status: checkStatusFor(mapped.company),
    provider: source,
    provider_ref: mapped.company.company_number,
    checked_at: checkedAt,
    expires_at: expiryFrom(checkedAt),
  });
  if (checkError) return { ok: false, message: "We saved the company but could not record the check. Please run it again.", values: raw };

  await supabase.rpc("log_event", {
    action: "company.checked",
    target: `company:${mapped.company.company_number}`,
    reason: `source=${source}; status=${mapped.company.status}; possible_director_match=${mapped.possibleDirectorMatch}`,
  });

  revalidatePath("/app/company");
  return { ok: true, message: `Company record read${source === "fixture" ? " from fictional test data" : " from Companies House"}.` };
}
