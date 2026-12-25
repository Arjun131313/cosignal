import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Card } from "@/components/ui";
import { MyApplication } from "./application";

export const metadata: Metadata = { title: "Your application", referrer: "no-referrer", robots: { index: false } };

export default function ApplicationPage() {
  return (
    <PublicPage>
      <PublicHero title="Your application">
        <p>Keep the email this link came in. Anybody who has the link can see this page.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <div className="max-w-2xl">
          <Card>
            <MyApplication />
          </Card>
        </div>
      </div>
    </PublicPage>
  );
}
