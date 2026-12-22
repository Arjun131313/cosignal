import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getSession } from "@/lib/session";
import { PublicHero, PublicPage } from "@/components/site-chrome";
import { Button, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Account suspended", robots: { index: false } };

async function Content() {
  const session = await getSession();
  if (!session?.ctx.suspended) redirect("/app");
  return (
    <div className="wrap grid max-w-2xl gap-4 pb-16">
      <p>Your loan records have not been deleted or changed, and this does not change what you or anyone else owes.</p>
      <p>If you think this is a mistake, or you want a copy of your data, contact us. We can lift a suspension once we have looked into it.</p>
      <form action="/auth/sign-out" method="post">
        <Button type="submit" variant="secondary">
          Sign out
        </Button>
      </form>
    </div>
  );
}

export default function AccountSuspendedPage() {
  return (
    <PublicPage>
      <PublicHero title="Your account is suspended" eyebrow="Your account">
        <p>Our staff have paused this account, so nothing in it can be opened for now.</p>
      </PublicHero>
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </PublicPage>
  );
}
