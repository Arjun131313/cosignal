import type { Metadata } from "next";
import { siteIsPublic } from "@/lib/public-pages";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Cookies",
  description: "What this site keeps in your browser. No advertising or tracking cookies.",
};

export default function CookiesPage() {
  return (
    <PublicPage>
      <PublicHero title="Cookies and storage">
        <p>No advertising cookies and no tracking cookies, so there is no banner to click.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="sign-in" title="When you sign in">
          <p>We set cookies that keep you signed in, whose names start with sb-. You cannot use an account without them. They go when you sign out. If you have more than one role, a cookie called cosignal_active_role remembers which you were using for up to a year.</p>
        </InfoSection>
        <InfoSection id="demo" title="When you use the demonstration">
          <p>What you save or type, such as shortlists and made-up messages, stays in your own browser. It is not sent to us. Clear it in your browser settings for this site.</p>
        </InfoSection>
        <InfoSection id="codes" title="When you open an invitation">
          <p>The code is kept in that browser tab while you create your account, then removed when you close the tab.</p>
        </InfoSection>
        {siteIsPublic() && (
          <InfoSection id="counting" title="Counting visits">
            <p>We may count how many times a few of our public pages are opened, how often somebody starts the early access form, and whether people came from a search engine, a social network, another site, another page here or straight here. Your browser sends us the page&apos;s name and one word for where you came from, never the address of that site or what you typed. We keep only a total for each day, with no cookie, internet address or device beside it. If your browser asks sites not to track you, it does not send this.</p>
          </InfoSection>
        )}
        <InfoSection id="person" title="Checking you are a person">
          <p>We may add a check from Cloudflare to the sign-in form to keep out automated sign-ups. It may read details of your browser to do that. It is not switched on unless you see it on the form.</p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
