import type { PastProjectEnding, PastProjectFields, PastProjectProblem } from "./database.types";
import { returnClaim } from "./marketplace/listing-draft";
import { PROPERTY_TYPES, REGIONS, STRATEGIES } from "./marketplace/types";
import type { FieldErrors } from "./validation";

/**
 * An operator's own account of projects they have finished. Always
 * self-reported, and never counted with loan records. The database
 * (save_past_project) makes every check here again.
 */

export const ENDINGS: readonly { key: PastProjectEnding; label: string }[] = [
  { key: "sold", label: "Sold" },
  { key: "refinanced", label: "Refinanced" },
  { key: "kept", label: "Kept, without refinancing" },
  { key: "none", label: "None of these" },
];

export const PROBLEMS: readonly { key: PastProjectProblem; label: string }[] = [
  { key: "late", label: "Finished later than planned" },
  { key: "over_budget", label: "Cost more than planned" },
  { key: "loss", label: "Lost money" },
  { key: "lenders_late", label: "Lenders were repaid late" },
  { key: "lenders_short", label: "Lenders were not repaid in full" },
  { key: "stopped", label: "Stopped before it was finished" },
];

export const problemLabels = (keys: readonly PastProjectProblem[]) => PROBLEMS.filter((p) => keys.includes(p.key)).map((p) => p.label);

export const PROJECT_FORM_FIELDS = ["title", "strategy", "propertyType", "town", "region", "started", "ended", "purchasePrice", "worksCost", "otherCosts", "ending", "endValue", "story"] as const;
export type ProjectFormValues = Record<(typeof PROJECT_FORM_FIELDS)[number], string> & { problems: PastProjectProblem[] };

/** "2024-03" from a month picker, or "03/2024" typed where the browser has none. Returns the first of the month. */
export function parseMonth(raw: string): string | null {
  const v = raw.trim();
  const m = v.match(/^(\d{4})-(\d{2})$/) ?? v.match(/^(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [y, mo] = v.includes("-") ? [m[1], m[2]] : [m[2], m[1].padStart(2, "0")];
  return Number(mo) >= 1 && Number(mo) <= 12 && Number(y) >= 1970 ? `${y}-${mo}-01` : null;
}

export function parseProjectForm(form: FormData, today: string, adding: boolean): { row: PastProjectFields; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const text = (k: string, min: number, max: number, what: string) => {
    const v = get(k);
    if (v.length < min) errors[k] = [what];
    else if (v.length > max) errors[k] = [`Use ${max.toLocaleString("en-GB")} characters or fewer.`];
    return v;
  };
  const choice = (k: string, options: readonly string[]) => {
    const v = get(k);
    if (!options.includes(v)) errors[k] = ["Choose one."];
    return v;
  };
  const month = (k: string) => {
    const v = parseMonth(get(k));
    if (!v) errors[k] = ["Enter a month and year, for example 03/2024."];
    return v ?? "";
  };
  const pounds = (k: string, max: number, missing: string): number => {
    const raw = get(k).replace(/[£,\s]/g, "");
    if (/^\d+$/.test(raw) && Number(raw) <= max) return Number(raw);
    errors[k] = [raw === "" ? missing : "Enter a whole number of pounds, for example 185,000."];
    return 0;
  };

  const ending = choice("ending", ENDINGS.map((e) => e.key)) as PastProjectEnding;
  const valued = ending === "sold" || ending === "refinanced";
  const problems = PROBLEMS.map((p) => p.key).filter((k) => form.getAll("problems").includes(k));
  const row: PastProjectFields = {
    title: text("title", 3, 120, "Give the project a short name."),
    strategy: choice("strategy", STRATEGIES),
    property_type: choice("propertyType", PROPERTY_TYPES),
    town: text("town", 2, 80, "Enter the town or city."),
    region: choice("region", REGIONS),
    started_on: month("started"),
    ended_on: month("ended"),
    purchase_price: pounds("purchasePrice", 100_000_000, "Enter what it cost to buy, or 0."),
    works_cost: pounds("worksCost", 100_000_000, "Enter what the works cost, or 0."),
    other_costs: pounds("otherCosts", 100_000_000, "Enter your other costs, or 0."),
    ending,
    end_value: get("endValue") === "" && !valued ? null : pounds("endValue", 500_000_000, ending === "sold" ? "Enter the sale price." : "Enter the value when you refinanced."),
    problems,
    story: text("story", 0, 1500, ""),
  };
  if (row.end_value === 0) {
    if (valued) errors.endValue ??= ["Enter an amount above £0."];
    row.end_value = null;
  }
  if (!errors.ended && row.ended_on > today) errors.ended = ["Past projects must have finished already."];
  if (!errors.started && !errors.ended && row.ended_on < row.started_on) errors.ended = ["This is before the start date."];
  for (const k of ["title", "story"] as const) {
    const claim = returnClaim(row[k]);
    if (claim) errors[k] ??= [`Remove “${claim}”. We do not allow words that could sound like a promise about money, even in another sense.`];
  }
  if (adding && problems.length && row.story.length < 20) errors.story ??= ["Say what happened, in at least 20 characters."];
  return { row, errors };
}

export const totalCost = (p: Pick<PastProjectFields, "purchase_price" | "works_cost" | "other_costs">) => p.purchase_price + p.works_cost + p.other_costs;

/** What the last figure is called, which depends on how the project ended. */
export const endValueLabel = (e: PastProjectEnding) => (e === "sold" ? "Sale price" : e === "refinanced" ? "Value when refinanced (operator's figure)" : "Value at the end (operator's estimate)");

// ---- Photos ----

export const MAX_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/**
 * Takes the hidden details out of a JPEG: where and when it was taken, the
 * camera, comments and embedded previews. Keeps only what is needed to draw it
 * (JFIF, colour profile, Adobe colour marker). Null if it is not a JPEG we can read.
 */
export function cleanJpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const keep: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  let drawn = false;
  while (i + 2 <= bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    if (marker === 0xff) {
      i += 1; // padding
      continue;
    }
    if (marker === 0xd9) {
      // The end of the picture. Anything after it, such as a second, hidden picture, is dropped.
      if (!drawn) return null;
      keep.push(bytes.subarray(i, i + 2));
      const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
      let at = 0;
      for (const k of keep) {
        out.set(k, at);
        at += k.length;
      }
      return out;
    }
    if (i + 4 > bytes.length) return null;
    const end = i + 2 + ((bytes[i + 2] << 8) | bytes[i + 3]);
    if (end < i + 4 || end > bytes.length) return null;
    const tag = new TextDecoder("latin1").decode(bytes.subarray(i + 4, Math.min(end, i + 16)));
    const app = marker >= 0xe0 && marker <= 0xef;
    const needed = (marker === 0xe0 && tag.startsWith("JFIF") && end - i === 18) /* longer ones hold a preview */ || (marker === 0xe2 && tag.startsWith("ICC_PROFILE")) || (marker === 0xee && tag.startsWith("Adobe"));
    if (marker !== 0xfe && (!app || needed)) keep.push(bytes.subarray(i, end));
    if (marker === 0xda) {
      // Picture data runs until the next real marker (0xff00 and the restart markers are part of it).
      // Some photos have several of these stretches, and details can hide between them, so carry on reading.
      let stop = end;
      while (stop + 1 < bytes.length && !(bytes[stop] === 0xff && bytes[stop + 1] !== 0x00 && !(bytes[stop + 1] >= 0xd0 && bytes[stop + 1] <= 0xd7))) stop += 1;
      if (stop + 1 >= bytes.length) return null;
      keep.push(bytes.subarray(end, stop));
      drawn = true;
      i = stop;
      continue;
    }
    i = end;
  }
  return null;
}
