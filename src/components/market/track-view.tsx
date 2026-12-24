"use client";

import { useEffect } from "react";
import { recordViewed } from "./saved-store";

/** Remembers a visit to this page, in this browser only, for "Recently viewed". */
export function TrackView({ kind, slug }: { kind: "operators" | "developments"; slug: string }) {
  useEffect(() => recordViewed(`${kind}/${slug}`), [kind, slug]);
  return null;
}
