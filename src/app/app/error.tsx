"use client";

import { WentWrong } from "@/components/went-wrong";

/** Inside the signed-in frame, so the menu still works. */
export default function MemberPageError({ error, retry }: { error: unknown; retry: () => void }) {
  return <WentWrong error={error} retry={retry} home={{ href: "/app", label: "Go to your dashboard" }} />;
}
