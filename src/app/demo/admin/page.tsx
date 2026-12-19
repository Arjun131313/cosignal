import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { AdminConsole } from "@/components/admin/console";

export const metadata: Metadata = { title: "Staff console (demonstration)" };

export default function DemoAdminPage() {
  return (
    <PublicPage>
      <PublicHero title="Staff console, simulated">
        <p>
          How our staff would check listings before publishing, check director matches, review track records, handle disputes and complaints, and suspend accounts.
          Every case is fictional and nothing leaves your browser.
        </p>
        <p>
          On the real service, staff use two-step sign-in, every action is written to a permanent audit log, and staff never read private
          messages between members or open an investor&rsquo;s documents.
        </p>
      </PublicHero>
      <AdminConsole />
    </PublicPage>
  );
}
