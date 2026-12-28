/**
 * How typed words are matched. A search is a set of words, not one exact
 * phrase: "hmo leeds" finds an HMO in Leeds in either order. A word matches
 * the start of any word it is compared with, so results narrow while somebody
 * is still typing.
 */

/** Words people add that say nothing about what they want. */
const FILLER = new Set(["a", "an", "and", "around", "at", "by", "for", "from", "in", "near", "of", "on", "or", "the", "to", "with", "based", "property", "properties", "project", "projects", "operator", "operators", "developer", "developers", "development", "developments"]);

/** What people say, and the word the marketplace uses for the same thing. */
const SAME: Record<string, string[]> = {
  apartment: ["flat"],
  flat: ["apartment"],
  renovation: ["refurbishment"],
  renovate: ["refurbishment"],
  refurb: ["refurbishment"],
  shared: ["hmo"],
  btl: ["let"],
  rental: ["let"],
  office: ["commercial"],
  brum: ["birmingham"],
  yorks: ["yorkshire"],
};

export const wordsIn = (text: string): string[] => text.toLowerCase().replace(/[’']/g, "").split(/[^a-z0-9£]+/).filter(Boolean);

const singular = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/** The words worth matching. Filler is kept only when there is nothing else. */
export function searchWords(q: string): string[] {
  const all = wordsIn(q);
  const useful = all.filter((w) => !FILLER.has(w));
  return useful.length ? useful : all;
}

/** "e8" and "ng2" are postcode districts. NG2 is a different place from NG24, so these must match whole. */
const DISTRICT = /^[a-z]{1,2}\d[a-z\d]?$/;

function wordHits(word: string, have: string[]): boolean {
  if (DISTRICT.test(word)) return have.includes(word);
  const base = singular(word);
  return [base, ...(SAME[base] ?? [])].some((w) => have.some((h) => h.startsWith(w)));
}

/** Whether every word typed is found in this text. An empty search finds everything. */
export function matchesWords(q: string, text: string): boolean {
  const have = wordsIn(text);
  return searchWords(q).every((w) => wordHits(w, have));
}

/** Edits needed to turn one word into another, counting two swapped letters as one. Stops caring above `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  return last[b.length];
}

/**
 * The search with misspelt words put right, or null when every word is known
 * or nothing is close. Only words nobody uses here are touched, and the page
 * always says what it searched for instead.
 */
export function correctSpelling(q: string, vocabulary: string[]): string | null {
  let changed = false;
  const fixed = searchWords(q).map((w) => {
    if (w.length < 4 || /\d/.test(w) || wordHits(w, vocabulary)) return w;
    const max = w.length >= 7 ? 2 : 1;
    let best: string | null = null;
    let least = max + 1;
    for (const v of vocabulary) {
      if (v.length < 4 || v[0] !== w[0]) continue;
      const n = editDistance(w, v, max);
      if (n < least) [best, least] = [v, n];
    }
    if (!best) return w;
    changed = true;
    return best;
  });
  return changed ? fixed.join(" ") : null;
}
