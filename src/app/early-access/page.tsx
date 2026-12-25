import type { Metadata } from "next";
import { EarlyAccess } from "@/components/email-list";

export const metadata: Metadata = {
  title: "Email list for investors",
  description: "For people who lend their own money to property operators. Hear when we open more accounts, and see five things to ask before you lend. Capital lent is at risk.",
};

export default function InvestorListPage() {
  return <EarlyAccess side="lender" />;
}
