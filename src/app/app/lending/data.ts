import "server-only";
import type { ServerSupabase } from "@/lib/supabase/server";

/** Everything the lending pages need. Row level security limits each table to the signed-in investor. */
export async function loadLending(supabase: ServerSupabase) {
  const [repayments, deals, names, receipts, extensions, labels] = await Promise.all([
    supabase.rpc("my_repayments"),
    supabase.from("my_deals").select("*").eq("my_side", "investor").order("created_at", { ascending: false }),
    supabase.from("lender_loan_names").select("deal_id, operator_name"),
    supabase.from("lender_receipts").select("*").order("received_on", { ascending: false }),
    supabase.from("loan_extensions").select("*"),
    supabase.rpc("my_loan_labels"),
  ]);
  const typed = new Map((names.data ?? []).map((n) => [n.deal_id, n.operator_name]));
  const dealById = new Map((deals.data ?? []).map((d) => [d.id, d]));
  return {
    failed: Boolean(repayments.error || deals.error || names.error || receipts.error || extensions.error || labels.error),
    rows: (repayments.data ?? []).filter((r) => r.my_side === "investor"),
    deals: deals.data ?? [],
    typed,
    receipts: receipts.data ?? [],
    extensions: extensions.data ?? [],
    labels: labels.data ?? [],
    about: (dealId: string) => {
      const d = dealById.get(dealId);
      return { title: d?.title ?? "Loan", operator: d?.status === "active" ? (d.counterparty_name ?? "Former member") : (typed.get(dealId) ?? null) };
    },
  };
}
