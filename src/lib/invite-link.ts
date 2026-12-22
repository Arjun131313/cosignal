import { useSyncExternalStore } from "react";
import { BRAND } from "./brand";

/**
 * The link an operator sends a lender. The code sits after the #, which
 * browsers never send to a server, so it does not end up in web logs.
 */
export const INVITE_PATH = "/invitation";
const KEY = "cosignal-invite";
const CODE = /^[0-9A-F]{16}$/;

const tidy = (v: string | null | undefined) => (v ?? "").replace(/[^0-9a-f]/gi, "").toUpperCase();

/** "1A2B-3C4D-5E6F-7A8B" from anything that contains exactly one code, otherwise "". */
export function codeFromHash(hash: string): string {
  const c = tidy(hash);
  return CODE.test(c) ? c.match(/.{4}/g)!.join("-") : "";
}

export const inviteLink = (origin: string, code: string) => `${origin}${INVITE_PATH}#${code}`;

export const inviteMessage = (origin: string, code: string) =>
  `I have started a record of our loan on ${BRAND}, so we can both keep track of it. Open this link to add your side. It is free for you, and they do not ask for documents or bank details. The link works once and lasts 14 days.\n\n${inviteLink(origin, code)}`;

const noSubscribe = () => () => {};

/** Reads the code from the address, and keeps it for this browser tab only while the lender moves between pages. */
function readInvite(): string {
  const fromAddress = codeFromHash(window.location.hash);
  try {
    if (fromAddress) window.sessionStorage.setItem(KEY, fromAddress);
    return fromAddress || codeFromHash(window.sessionStorage.getItem(KEY) ?? "");
  } catch {
    return fromAddress; // storage is switched off in this browser
  }
}

/** The code from the link the visitor opened, or "" (always "" on the server). */
export const useInviteCode = () => useSyncExternalStore(noSubscribe, readInvite, () => "");

export function forgetInvite() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
