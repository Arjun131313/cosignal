import type { Metadata } from "next";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { ListingForm } from "@/components/market/listing-form";

export const metadata: Metadata = {
  title: "List a development (demonstration)",
  description: "Try writing a listing for a fictional development. Nothing is published or sent.",
};

export default function ListDevelopmentPage() {
  return (
    <PublicPage>
      <PublicHero title="List a development" eyebrow="Operators · demonstration">
        <p>
          Enter the costs and value of a project and see what investors would see: the funding sought, how much of your own money is in, and how far the
          finished value could fall before private capital is not repaid. Nothing is published or sent.
        </p>
      </PublicHero>
      <div className="wrap pb-16">
        <ListingForm />
      </div>
    </PublicPage>
  );
}
