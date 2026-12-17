/**
 * Simple director-name matching. It is a hint for staff, never a decision:
 * a match is always shown as "possible match, reviewed by staff".
 */

const TITLES = new Set(["mr", "mrs", "ms", "miss", "mx", "dr", "prof", "sir", "dame", "lord", "lady", "rev"]);
const SUFFIXES = new Set(["jr", "snr", "sr", "jnr", "obe", "mbe", "cbe", "kc", "qc"]);

/** Director-type roles that count when looking for the member among active officers. */
export const DIRECTOR_ROLES = new Set([
  "director",
  "corporate-director",
  "nominee-director",
  "corporate-nominee-director",
  "llp-designated-member",
  "llp-member",
]);

/**
 * Companies House lists natural persons as "SURNAME, Forenames". Turn either
 * that or "Forenames Surname" into lower-case tokens without accents, titles
 * or punctuation, with the surname last.
 */
export function nameTokens(raw: string): string[] {
  if (!raw) return [];
  let s = raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  const comma = s.indexOf(",");
  if (comma > -1) s = `${s.slice(comma + 1)} ${s.slice(0, comma)}`;
  return s
    .toLowerCase()
    .replace(/[^a-z\s'-]/g, " ")
    .replace(/['-]/g, "")
    .split(/\s+/)
    .filter((t) => t && !TITLES.has(t) && !SUFFIXES.has(t));
}

/**
 * True when first name and surname agree. Middle names are optional on either
 * side, so "Alex Tester" matches "TESTER, Alex Jordan".
 */
export function namesMatch(memberName: string, officerName: string): boolean {
  const a = nameTokens(memberName);
  const b = nameTokens(officerName);
  if (a.length < 2 || b.length < 2) return false;
  return a[0] === b[0] && a[a.length - 1] === b[b.length - 1];
}

export function isActiveDirector(officer: { officer_role: string; resigned_on?: string | null }): boolean {
  return DIRECTOR_ROLES.has(officer.officer_role) && !officer.resigned_on;
}
