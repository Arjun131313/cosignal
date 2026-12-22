"use client";

import { WentWrong } from "@/components/went-wrong";

export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main" className="wrap">
      <WentWrong error={error} retry={retry} home={{ href: "/", label: "Go to the home page" }} />
    </main>
  );
}
