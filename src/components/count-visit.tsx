"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { visitName, visitSource } from "@/lib/visits";

const send = (name: string, source: string) => void navigator.sendBeacon("/count", JSON.stringify({ name, source }));

/** Adds one to a day's total for a public page. Nothing is stored in, or read from, the visitor's browser. */
export function CountVisit() {
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    // Somebody who asks sites not to track them is not even counted.
    if ((navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl || navigator.doNotTrack === "1") return;
    const name = visitName(path);
    const source = first.current ? visitSource(document.referrer, location.hostname) : "this_site";
    first.current = false;
    if (name) send(name, source);
    if (name !== "apply_opened") return;
    const started = () => send("apply_started", "this_site");
    document.addEventListener("input", started, { once: true });
    return () => document.removeEventListener("input", started);
  }, [path]);
  return null;
}
