import {
  Banknote, BadgePoundSterling, Building2, CalendarCheck, ClipboardList, Columns2, EyeOff, FileCheck2, Handshake, Hourglass, Layers, ListChecks, MessageSquareText, Network, Repeat, Scale, Send,
  SlidersHorizontal, Star, Tags, TriangleAlert, UserRound, UserSearch, WalletCards, type LucideIcon,
} from "lucide-react";
import { BENEFITS, type Benefit } from "@/lib/benefits";
import type { ListSide } from "@/lib/email-list";

const ICONS: Record<string, LucideIcon> = {
  discover: UserSearch, history: FileCheck2, compare: Columns2, match: SlidersHorizontal, track: CalendarCheck, free: BadgePoundSterling,
  problems: TriangleAlert, direct: MessageSquareText, terms: Handshake, evidence: Tags, portfolio: Layers, reviews: Star, private: EyeOff,
  funds: WalletCards, record: ListChecks, showcase: Building2, network: Network, repeat: Repeat, fee: Banknote,
  time: Hourglass, profile: UserRound, matching: SlidersHorizontal, talk: MessageSquareText, reporting: Send, manage: ClipboardList, level: Scale,
};

export function BenefitIcon({ of }: { of: string }) {
  const Icon = ICONS[of] ?? ListChecks;
  return <Icon size={26} strokeWidth={1.6} aria-hidden="true" className="text-teal-600" />;
}

export function BenefitList({ items, className }: { items: readonly Benefit[]; className?: string }) {
  return (
    <ul className={className}>
      {items.map((b) => (
        <li key={b.key} className="flex gap-4">
          <span className="mt-0.5 shrink-0">
            <BenefitIcon of={b.key} />
          </span>
          <span className="min-w-0">
            <span className="block text-lg font-semibold leading-snug text-ink-900">{b.t}</span>
            <span className="mt-1 block leading-relaxed text-ink-600">{b.d}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Every benefit for one side, sorted by whether a member can use it yet. For the investor and operator pages. */
export function AllBenefits({ side }: { side: ListSide }) {
  const items = [...BENEFITS[side].top, ...BENEFITS[side].more];
  const groups = [
    { t: "When we launch", note: "Built, and shown here with made-up people. Finding and contacting real people stays off until we have written specialist regulatory advice.", items: items.filter((b) => !b.today) },
    { t: "Already works", note: "For loans you have agreed yourself. You need an invitation to open an account.", items: items.filter((b) => b.today) },
  ];
  return (
    <div className="grid gap-12" data-testid="all-benefits">
      {groups.map((g) => (
        <div key={g.t}>
          <h3 className="font-display text-xl text-ink-900">{g.t}</h3>
          <p className="mt-1 max-w-2xl text-ink-600">{g.note}</p>
          <BenefitList items={g.items} className="mt-6 grid gap-x-12 gap-y-7 sm:grid-cols-2 lg:grid-cols-3" />
        </div>
      ))}
    </div>
  );
}
