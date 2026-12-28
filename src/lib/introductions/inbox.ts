import { developmentFor, investorShownToOperator, statusText, waitingOn, type Introduction, type Side } from "./index";
import { operatorBySlug, placeLabel } from "@/lib/marketplace";
import { matchesWords } from "@/lib/marketplace/words";

export const INBOX_VIEWS = { all: "All", turn: "Your turn", ended: "Ended" } as const;
export type InboxView = keyof typeof INBOX_VIEWS;

const ENDED: Introduction["status"][] = ["declined", "withdrawn", "closed"];

/** Who is on the other side, as this side may see them. Operators see a reference, never a name. */
export function otherParty(i: Introduction, side: Side): string {
  if (side === "investor") return operatorBySlug(i.operatorSlug)?.company ?? "The operator";
  return investorShownToOperator(i.investorRef).ref;
}

/** The latest thing said, and when anything last happened. */
export function lastWord(i: Introduction, side: Side): { text: string; at: string } {
  const m = i.messages.at(-1);
  const at = [i.requestedOn, i.respondedOn, m?.at, ...i.events.map((e) => e.at)].filter((x): x is string => !!x).sort().at(-1)!;
  return { text: m ? `${m.from === side ? "You: " : ""}${m.text}` : statusText(i), at };
}

const inView = (i: Introduction, side: Side, v: InboxView) => v === "all" || (v === "turn" ? waitingOn(i) === side : ENDED.includes(i.status));

export const inboxCount = (list: Introduction[], side: Side, v: InboxView) => list.filter((i) => inView(i, side, v)).length;

/** The list on the left: one view of it, narrowed by the words typed. The order is left alone. */
export function inbox(list: Introduction[], side: Side, v: InboxView, q: string): Introduction[] {
  return list.filter((i) => {
    if (!inView(i, side, v)) return false;
    const d = developmentFor(i);
    return !q.trim() || matchesWords(q, [i.id, otherParty(i, side), d?.title, d && placeLabel(d.place), statusText(i), ...i.messages.map((m) => m.text)].join(" "));
  });
}

/** Questions worth asking early. They are only offered: nothing is added until somebody presses one. */
export const PROMPTS: Record<Side, string[]> = {
  investor: ["Who would be repaid before me?", "What happens if the work runs late?", "How would you repay if it does not sell or refinance?", "Could I visit the property?"],
  operator: ["What would you like to know first?", "Would you like to visit the property?", "Which documents would help you most?"],
};

/** Adds a question to what is already written, once. */
export function withPrompt(text: string, prompt: string): string {
  if (text.includes(prompt)) return text;
  const t = text.trimEnd();
  return t ? `${t} ${prompt}` : prompt;
}
