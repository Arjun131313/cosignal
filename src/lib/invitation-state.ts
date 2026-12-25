import type { InvitationState } from "./database.types";
import { formatDate } from "./format";
import { ROLE_LABELS } from "./roles";

/** "an operator", "an investor", "a builder". */
export const asRole = (side: InvitationState["side"]) => {
  const label = side ? ROLE_LABELS[side].label.toLowerCase() : "member";
  return `${/^[aeiou]/.test(label) ? "an" : "a"} ${label}`;
};

/** What to tell somebody about the invitation they are holding, and what they can do about it. */
export function invitationWords(s: InvitationState): { title: string; text: string } {
  switch (s.state) {
    case "ready":
      return {
        title: `You are invited to join as ${asRole(s.side)}`,
        text: [s.email_hint && `It was sent to ${s.email_hint}, and only that address can use it.`, s.expires_at && `It works once, and runs out on ${formatDate(s.expires_at)}.`].filter(Boolean).join(" "),
      };
    case "wrong_email":
      return { title: "This invitation is for a different email address", text: `It was sent to ${s.email_hint ?? "another address"}. Use that address, or ask whoever invited you to send one to the address you want.` };
    case "used":
      return { title: "This invitation has already been used", text: "Each one opens one account. If that was you, sign in. If not, ask whoever invited you for a new one." };
    case "replaced":
      return { title: "There is a newer invitation", text: "We sent a replacement, so this one no longer works. Look for our latest email." };
    case "withdrawn":
      return { title: "This invitation was withdrawn", text: "It no longer works. Ask whoever invited you if you think that is a mistake." };
    case "expired":
      return { title: "This invitation has run out", text: `Invitations last 14 days. Ask whoever invited you for a new one.` };
    default:
      return { title: "We do not know that code", text: "Check it against your invitation. It is 16 letters and numbers, from 0 to 9 and A to F." };
  }
}
