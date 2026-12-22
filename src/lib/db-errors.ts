/**
 * Turns errors raised by our own database functions into sentences for
 * members. Those functions raise short, plain-English reasons with these
 * codes; anything else (connection problems, unexpected errors) gets a
 * generic message so internal details are never shown.
 */
const OUR_CODES = new Set(["42501", "22023", "P0002", "54000"]);

const REWRITES: [RegExp, string][] = [
  [/^this code is not valid or has expired$/i, "That code is not valid or has expired. Ask the other party to check it, or to make a new one."],
  [/^you need the (operator|investor) role/i, "You need the $1 role for this. Add it from your roles page first."],
  [/^permission denied/i, "You do not have permission to do that."],
  [/is append-only/i, "This history cannot be changed."],
  [/^no open invite of yours/i, "This record is no longer waiting for someone to join."],
  [/^deal identity cannot be changed/i, "The parties to a loan record cannot be changed."],
  [/^rate must be between/i, "Enter a yearly interest rate between 0 and 100."],
];

export function dbErrorMessage(error: { code?: string | null; message?: string | null } | null | undefined): string {
  const generic = "Something went wrong. Please try again.";
  if (!error?.message || !error.code || !OUR_CODES.has(error.code)) return generic;
  const msg = error.message.trim();
  for (const [re, out] of REWRITES) {
    const m = msg.match(re);
    if (m) return out.replace("$1", m[1] ?? "");
  }
  // Our raised messages are short lower-case phrases; present them as a sentence.
  if (msg.length > 160) return generic;
  const sentence = msg.charAt(0).toUpperCase() + msg.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}
