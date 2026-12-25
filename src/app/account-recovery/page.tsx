import type { Metadata } from "next";
import Link from "next/link";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Bullets, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Account recovery",
  description: "What to do if you have forgotten your password, lost your phone, or think someone else has signed in.",
};

const link = "font-semibold text-ink-900 underline underline-offset-2";

export default function AccountRecoveryPage() {
  return (
    <PublicPage>
      <PublicHero title="Getting back into your account">
        <p>We never ask for your password or a sign-in code, by email, phone or message.</p>
      </PublicHero>
      <div className="wrap pb-16">
        <InfoSection id="password" title="You forgot your password">
          <p><Link href="/forgot-password" className={link}>Ask for a new one</Link> and open the link we email you. If nothing comes, look in your junk folder and check it is the address you joined with. The page says the same thing whether or not an address has an account.</p>
        </InfoSection>
        <InfoSection id="confirm" title="The link to confirm your email never came, or has run out">
          <p><Link href="/confirm-email" className={link}>Ask for a new link</Link>. You do not need your invitation code again.</p>
        </InfoSection>
        <InfoSection id="phone" title="You lost the phone you use for codes">
          <p>Sign in with your email and password, then choose Lost your phone? and type one of the backup codes you saved. You can then set up your new phone.</p>
        </InfoSection>
        <InfoSection id="codes" title="You have no backup codes">
          <p><Link href="/contact" className={link}>Write to us</Link> and choose Signing in or my account. For now the contact form opens only after you have typed your email and password. We have to be sure it is you, so this takes longer and may include a video call.</p>
        </InfoSection>
        <InfoSection id="someone" title="Someone else may have signed in">
          <Bullets
            items={[
              "Change your password. That signs out every other device.",
              "If you use that password anywhere else, change it there too.",
              "Write to us, so we can look at what was done.",
            ]}
          />
        </InfoSection>
        <InfoSection id="email" title="You no longer have that email address">
          <p>Write to us while you can still sign in, and we will check who you are before changing it. If you have lost both your password and your email address, there is no way to reach us yet. We will add one before we open to the public.</p>
        </InfoSection>
      </div>
    </PublicPage>
  );
}
