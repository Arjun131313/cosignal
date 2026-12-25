/** Plain functions, so the server can use them too. */
const CODE = /^[0-9A-F]{16}$/;

const tidy = (v: string | null | undefined) => (v ?? "").replace(/[^0-9a-f]/gi, "").toUpperCase();

/** "1A2B-3C4D-5E6F-7A8B" from anything that contains exactly one code, otherwise "". */
export function codeFromHash(hash: string): string {
  const c = tidy(hash);
  return CODE.test(c) ? c.match(/.{4}/g)!.join("-") : "";
}
