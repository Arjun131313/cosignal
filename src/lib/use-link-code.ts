import { useSyncExternalStore } from "react";
import { codeFromHash } from "./invite-link";

const onHash = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

/** The private code after the # in this page's address. Null until the page is running in a browser, "" when there is none. */
export const useLinkCode = () => useSyncExternalStore<string | null>(onHash, () => codeFromHash(window.location.hash), () => null);
