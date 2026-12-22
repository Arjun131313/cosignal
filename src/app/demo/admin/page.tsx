import type { Metadata } from "next";
import { PublicPage } from "@/components/site-chrome";
import { AdminConsole } from "@/components/admin/console";

export const metadata: Metadata = { title: "Staff console (demonstration)" };

export default function DemoAdminPage() {
  return (
    <PublicPage>
      <AdminConsole />
    </PublicPage>
  );
}
