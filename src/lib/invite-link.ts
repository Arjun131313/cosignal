import { useSyncExternalStore } from "react";
import { BRAND } from "./brand";
import { codeFromHash } from "./invite-code";

export { codeFromHash };

/**
 * The link an operator sends a lender. The code sits after the #, which
 * browsers never send to a server, so it does not end up in web logs.
 */
export const INVITE_PATH = "/invitation";
const KEY = "cosignal-invite";

export type InviteFor = "loan" | "past-loans";

export const inviteLink = (origin: string, code: string, what: InviteFor = "loan") => `${origin}${INVITE_PATH}${what === "past-loans" ? "/past-loans" : ""}#${code}`;

export const inviteMessage = (origin: string, code: string, what: InviteFor = "loan") =>
  `${
    what === "loan"
      ? `I have started a record of our loan on ${BRAND}, so we can both keep track of it. Open this link to add your side. It is free for you, and they do not ask for documents or bank details. The link works once and lasts 14 days.`
      : `I am putting my past loans on ${BRAND}, including ours. Please open this link and say whether each one was repaid, and when. Say what really happened, good or bad. It is free for you, and they do not ask for documents or bank details. The link works once and lasts 30 days.`
  }\n\n${inviteLink(origin, code, what)}`;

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
