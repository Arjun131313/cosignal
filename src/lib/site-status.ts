import "server-only";
import { getPublicSupabaseConfig } from "./env";
import { createClient } from "./supabase/server";

export type StatusRow = { label: string; state: "up" | "down" | "off"; text: string };

const UP = "Working";
const DOWN = "Not answering. We may already be looking into it.";
const NOT_SET_UP = "Not connected on this copy of the site";

/** Asks each service one harmless question. Says nothing about anybody, and never why something failed. */
export async function siteStatus(): Promise<StatusRow[]> {
  const site: StatusRow = { label: "This website and the demonstration", state: "up", text: UP };
  const config = getPublicSupabaseConfig();
  const supabase = await createClient();
  if (!config || !supabase) return [site, { label: "Sign-in", state: "off", text: NOT_SET_UP }, { label: "Accounts and loan records", state: "off", text: NOT_SET_UP }];
  const signal = AbortSignal.timeout(4000);
  const [auth, form, applications, list] = await Promise.all([
    fetch(`${config.url}/auth/v1/health`, { headers: { apikey: config.key }, signal, cache: "no-store" }).then((r) => r.ok, () => false),
    supabase.rpc("contact_form_open").abortSignal(signal),
    supabase.rpc("invitation_requests_open").abortSignal(signal),
    supabase.rpc("pilot_list_open").abortSignal(signal),
  ]);
  const row = (label: string, ok: boolean): StatusRow => ({ label, state: ok ? "up" : "down", text: ok ? UP : DOWN });
  const opens = (label: string, r: { data: boolean | null; error: unknown }, closed: string): StatusRow => (r.error ? row(label, false) : { label, state: r.data ? "up" : "off", text: r.data ? "Open" : closed });
  return [
    site,
    row("Sign-in", auth),
    row("Accounts and loan records", !form.error),
    opens("Contact form", form, "Members only for now"),
    opens("Applying for early access", applications, "Not open yet"),
    opens("Email list", list, "Not open yet"),
  ];
}
