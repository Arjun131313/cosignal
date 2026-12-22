"use client";

import { WentWrong } from "@/components/went-wrong";

/** Inside the signed-in frame, so the menu still works. */
export default function StaffPageError({ error, retry }: { error: unknown; retry: () => void }) {
  return <WentWrong error={error} retry={retry} home={{ href: "/admin", label: "Go to the staff page" }} />;
}
