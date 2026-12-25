import type { Metadata } from "next";
import { EarlyAccess } from "@/components/email-list";

export const metadata: Metadata = {
  title: "Email list for property operators",
  description: "For property operators who borrow from private investors. Hear when we open more accounts, and see five things an investor will ask you.",
};

export default function OperatorListPage() {
  return <EarlyAccess side="operator" />;
}
