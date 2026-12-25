import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Card } from "@/components/ui";
import { ListChoice } from "./choice";

export const metadata: Metadata = { title: "Our email list", referrer: "no-referrer", robots: { index: false } };

export default function ConfirmListPage() {
  return (
    <PublicPage>
      <PublicHero title="Do you want our news?">
        <p>You choose here. Nothing happens until you press a button.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <div className="max-w-xl">
          <Card>
            <ListChoice />
          </Card>
        </div>
      </div>
    </PublicPage>
  );
}
