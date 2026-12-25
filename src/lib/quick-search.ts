import { DEVELOPMENTS, OPERATORS, compactPounds, placeLabel, postcodeDistrict } from "./marketplace";

/**
 * The index behind the quick search (Ctrl K or ⌘ K). Everything here is
 * already public: pages, fictional operators and fictional developments.
 */
export type SearchGroup = "Pages" | "Operators" | "Developments";
export type SearchItem = { group: SearchGroup; label: string; hint: string; href: string; words: string };

const PAGES: [label: string, hint: string, href: string, extra?: string][] = [
  ["Operators", "Every operator and their record", "/marketplace", "marketplace developers companies browse"],
  ["Developments", "Every project", "/marketplace?tab=developments", "marketplace listings browse projects"],
  ["Map", "Developments on the UK map", "/marketplace?tab=developments&view=map", "location where"],
  ["Investor profiles", "What investors are looking for", "/marketplace/investors", "capital"],
  ["Saved", "Kept in this browser", "/marketplace/saved", "favourites bookmarks"],
  ["Compare operators", "Side by side", "/marketplace/compare", "versus"],
  ["Investor dashboard", "Demonstration", "/demo/investor", "portfolio repayments"],
  ["Operator dashboard", "Demonstration", "/demo/operator", "updates enquiries"],
  ["Introductions", "Simulation", "/demo/introductions", "message request"],
  ["Try the demo", "Look around with example people", "/demo", "demonstration example"],
  ["One loan, both sides", "Demonstration", "/demo/loan", "milestones confirm dispute"],
  ["Sign-up checks", "Demonstration", "/demo/join", "register identity verification"],
  ["List a development", "Demonstration", "/demo/list", "create listing"],
  ["Shared track record", "Sample profile", "/sample-profile", "fernhollow"],
  ["For investors", "How it works for capital investors", "/for-lenders", "lenders"],
  ["For operators", "How it works for operators", "/for-operators", "developers"],
  ["Pricing", "Plans and fees", "/pricing", "cost price £40 founding"],
  ["Trust Centre", "Checks, security and the demonstration", "/trust", "safety privacy regulation"],
  ["About", "Who we are", "/about"],
  ["Support", "Help and answers", "/support", "help faq"],
  ["Contact", "Get in touch", "/contact", "email"],
  ["Sign in", "Your account", "/sign-in", "login log in"],
  ["Create an account", "Sign up", "/sign-up", "register join"],
];

export const SEARCH_ITEMS: SearchItem[] = [
  ...PAGES.map(([label, hint, href, extra = ""]) => ({ group: "Pages" as const, label, hint, href, words: `${label} ${hint} ${extra}`.toLowerCase() })),
  ...OPERATORS.map((o) => ({
    group: "Operators" as const,
    label: o.company,
    hint: `${o.lead.name}, ${o.base.town}`,
    href: `/marketplace/operators/${o.slug}`,
    words: `${o.company} ${o.lead.name} ${o.base.town} ${o.companyNumber} ${o.base.district} ${o.headline}`.toLowerCase(),
  })),
  ...DEVELOPMENTS.map((d) => ({
    group: "Developments" as const,
    label: d.title,
    hint: `${placeLabel(d.place)}, ${compactPounds(d.fundingRequired)} funding need`,
    href: `/marketplace/developments/${d.slug}`,
    words: `${d.title} ${placeLabel(d.place, true)} ${d.place.district} ${d.strategy} ${d.stage} ${d.status}`.toLowerCase(),
  })),
];

/** Pages shown before anything is typed. */
const SUGGESTED = ["/marketplace", "/marketplace?tab=developments", "/marketplace?tab=developments&view=map", "/demo/investor", "/demo/operator", "/pricing"];

/** Every word typed must appear. Matches at the start of the name come first, and so does the group holding the best match. */
export function quickSearch(query: string, limitPerGroup = 5): SearchItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return SUGGESTED.map((h) => SEARCH_ITEMS.find((i) => i.href === h)!);
  const district = postcodeDistrict(q)?.toLowerCase();
  const terms = q.split(/\s+/);
  // A postcode must match a whole district, so NG2 never finds NG24.
  const hits = SEARCH_ITEMS.filter((i) => (district ? i.words.split(" ").includes(district) : terms.every((t) => i.words.includes(t))));
  const rank = (i: SearchItem) => (i.label.toLowerCase().startsWith(q) ? 0 : i.label.toLowerCase().includes(q) ? 1 : 2);
  return (["Pages", "Operators", "Developments"] as const)
    .map((g) => hits.filter((i) => i.group === g).sort((a, b) => rank(a) - rank(b)))
    .filter((group) => group.length > 0)
    .sort((a, b) => rank(a[0]) - rank(b[0]))
    .flatMap((group) => group.slice(0, limitPerGroup));
}
