import { OPERATORS } from "./operators";
import type { Operator } from "./types";

export type SimilarOperator = { operator: Operator; shared: string };

/**
 * Others who do the same kind of work, to look at beside this one. Chosen by
 * kinds of project and area in common, and by nothing on the record: this is
 * not a ranking, and being listed says nothing about how good somebody is.
 */
export function similarOperators(o: Operator, limit = 3): SimilarOperator[] {
  return OPERATORS.filter((x) => x.slug !== o.slug)
    .map((x) => {
      const kinds = x.strategies.filter((s) => o.strategies.includes(s));
      const areas = x.areas.filter((a) => o.areas.includes(a));
      return { operator: x, kinds, areas, score: kinds.length * 2 + areas.length };
    })
    .filter((x) => x.kinds.length > 0)
    .sort((a, b) => b.score - a.score || a.operator.company.localeCompare(b.operator.company))
    .slice(0, limit)
    .map(({ operator, kinds, areas }) => ({ operator, shared: `Also: ${[...kinds, ...areas.slice(0, 1)].join(", ")}` }));
}
