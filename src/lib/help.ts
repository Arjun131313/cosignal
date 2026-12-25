import type { HelpKind } from "./database.types";

/** What a member can write to staff about. Used by the member's page and the staff queue. */
export const HELP_KINDS: Record<HelpKind, string> = {
  loan: "A loan record",
  account: "My account",
  security: "Something I do not recognise on my account",
  correction: "Something you hold about me is wrong",
  membership: "My membership or an invoice",
  complaint: "A complaint about us or another member",
};
export const isHelpKind = (v: unknown): v is HelpKind => typeof v === "string" && Object.hasOwn(HELP_KINDS, v);
