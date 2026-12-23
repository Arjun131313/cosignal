import { PRIVACY } from "./privacy";
import { TERMS } from "./terms";

export { LEGAL_PUBLISHED } from "./published";

export type Block = string | { bullets: readonly string[] } | { head: readonly string[]; rows: readonly (readonly string[])[] };
export type LegalDocument = { title: string; intro: string; sections: readonly { title: string; body: readonly Block[] }[] };

export const LEGAL = { privacy: PRIVACY, terms: TERMS } as const;
export type LegalKey = keyof typeof LEGAL;
export const isLegalKey = (v: string): v is LegalKey => Object.hasOwn(LEGAL, v);

/** Every [blank] still to fill in. */
export const blanks = (doc: LegalDocument): string[] => JSON.stringify(doc.sections.map((s) => [s.title, s.body.map((b) => (typeof b === "string" ? b : Object.values(b).flat(2)))]).flat(3)).match(/\[[A-Za-z0-9][^\]"]*\]/g) ?? [];
