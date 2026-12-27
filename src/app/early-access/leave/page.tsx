import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Card } from "@/components/ui";
import { LeaveList } from "./choice";

export const metadata: Metadata = { title: "Leave our email list", referrer: "no-referrer", robots: { index: false } };

export default function LeaveListPage() {
  return (
    <PublicPage>
      <PublicHero title="Leave our email list?">
        <p>Press the button and we take your address off straight away.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <div className="max-w-xl">
          <Card>
            <LeaveList />
          </Card>
        </div>
      </div>
    </PublicPage>
  );
}
