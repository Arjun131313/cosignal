"use server";

import { revalidatePath } from "next/cache";
import { checkStatusFor, expiryFrom, mapCompaniesHouse } from "@/lib/companies-house/map";
import { CompaniesHouseBusyError, CompaniesHouseKeyError, CompaniesHouseUnavailableError, CompanyNotFoundError, fetchCompanyBundle } from "@/lib/companies-house/client";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { businessSchema } from "@/lib/business";
import { dbErrorMessage } from "@/lib/db-errors";
import { isUuid } from "@/lib/ids";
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

  // Companies House limits how often we may ask, for everyone together.
  const { count: recent } = await supabase.from("verification_checks").select("id", { count: "exact", head: true }).eq("user_id", ctx.userId).eq("kind", "company").gte("checked_at", new Date(Date.now() - 3_600_000).toISOString());
  if ((recent ?? 0) >= 10) return { ok: false, message: "You have checked a company 10 times in the last hour. Please try again later.", values: raw };

  let result;
  try {
    result = await fetchCompanyBundle(companyNumber);
  } catch (e) {
    if (e instanceof CompanyNotFoundError) {
      return { ok: false, message: `We could not find a company with number ${companyNumber}.`, fieldErrors: { companyNumber: ["No company found with this number."] }, values: raw };
    }
    if (e instanceof CompaniesHouseKeyError) {
      console.error("Companies House refused our key. Check COMPANIES_HOUSE_API_KEY in the site settings.");
      return { ok: false, message: "Company checks are not working at the moment. This is a problem on our side, not with your company. Please try again later.", values: raw };
    }
    if (e instanceof CompaniesHouseBusyError) return { ok: false, message: "Companies House is busy. Please try again in 5 minutes.", values: raw };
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

  // The company record already says what kind of business this is, so a failure here loses nothing.
  await supabase.rpc("save_operator_business", { p_type: "limited_company", p_trading_name: "", p_address: "", p_since: null });
  await supabase.rpc("log_event", {
    action: "company.checked",
    target: `company:${mapped.company.company_number}`,
    reason: `source=${source}; status=${mapped.company.status}; possible_director_match=${mapped.possibleDirectorMatch}`,
  });

  revalidatePath("/app/company");
  return { ok: true, message: `Company record read${source === "fixture" ? " from fictional test data" : " from Companies House"}.` };
}

/** For a sole trader or an ordinary partnership: nothing to look up, so we keep what they tell us. */
export async function saveBusinessAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/company");
  const parsed = businessSchema.safeParse(Object.fromEntries(["type", "tradingName", "address", "tradingSince"].map((k) => [k, String(formData.get(k) ?? "")])));
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  const { type, tradingName, address, tradingSince } = parsed.data;
  const { error } = await supabase.rpc("save_operator_business", { p_type: type, p_trading_name: tradingName, p_address: address, p_since: tradingSince });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  revalidatePath("/app/company");
  return { ok: true, message: "Saved." };
}

/** Asks staff to post a code to the registered office. ask_company_letter() checks the company is this member's, active and has an address. */
export async function askLetterAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/company");
  const id = formData.get("company");
  if (!isUuid(id)) return { ok: false, message: "We could not find that company. Reload the page and try again." };
  const { error } = await supabase.rpc("ask_company_letter", { p_company_id: id });
  return error ? { ok: false, message: dbErrorMessage(error) } : { ok: true, message: "Asked. We will tell you when we post it." };
}

const CODE_ANSWERS = {
  wrong: "That code is not right. Check the letter and try again.",
  too_many: "That is too many wrong tries, so this code no longer works. Write to us and we can post a new one.",
  expired: "That code has run out. Write to us and we can post a new one.",
} as const;

export async function enterLetterCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireMember("/app/company");
  const id = formData.get("letter");
  const code = String(formData.get("code") ?? "").trim();
  if (!isUuid(id)) return { ok: false, message: "We could not find that letter. Reload the page and try again." };
  if (!code) return { ok: false, message: "Enter the code from the letter." };
  const { data, error } = await supabase.rpc("use_company_code", { p_letter_id: id, p_code: code });
  if (error) return { ok: false, message: dbErrorMessage(error) };
  if (data !== "ok") return { ok: false, message: CODE_ANSWERS[data] };
  revalidatePath("/app/company");
  return { ok: true, message: "Thank you. Your profile now shows this." };
}
