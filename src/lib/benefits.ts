import type { ListSide } from "./email-list";

/**
 * Why somebody would join, from the founder's brief of 26 December 2026. The
 * launch page and the investor and operator pages all read from here, so a
 * claim is worded once. Each one matches something that is built. `today`
 * means a member can already use it for a loan they have agreed; the rest is
 * built and switched off until launch.
 */
export type Benefit = { key: string; t: string; d: string; today?: true };

type Audience = { title: string; top: readonly Benefit[]; more: readonly Benefit[] };

export const BENEFITS: Record<ListSide, Audience> = {
  lender: {
    title: "Discover property operators you can assess for yourself.",
    top: [
      { key: "discover", t: "Discover vetted property operators", d: "Before you can find them we check their identity and their business, and look into some of their past projects. It is not a credit check." },
      { key: "history", t: "Review repayment histories", d: "See which recorded loans were repaid, which were late, and which the lender confirmed." },
      { key: "compare", t: "Compare projects side by side", d: "Funding needed, security offered, borrowing against finished value, and how they plan to repay." },
      { key: "match", t: "Get matches that fit you", d: "Set your amount, areas, loan length and type of project. We show what fits and what does not." },
      { key: "track", t: "Track progress and repayments", d: "Photos, updates, confirmed steps and every due date in one place.", today: true },
      { key: "free", t: "Free for investors", d: "No subscription, and there will be no introduction fee.", today: true },
    ],
    more: [
      { key: "problems", t: "See problems before you decide", d: "Late repayments, defaults and disputes recorded here stay on an operator's record. Ask about loans that are not on it." },
      { key: "direct", t: "Deal with the operator directly", d: "Ask for an introduction. Once the operator accepts, you message each other, and we do not negotiate for either of you." },
      { key: "terms", t: "Agree your own terms", d: "You and the operator settle the interest, the repayment date and the contract, each with your own solicitor. We take no part in it." },
      { key: "evidence", t: "Know how each figure is known", d: "Every figure is labelled independently verified, confirmed by both sides or self-reported. We do not check loan documents yet, so the first label is not in use." },
      { key: "portfolio", t: "See all your loans together", d: "What is still owed to you, which loans are open and when each is due.", today: true },
      { key: "reviews", t: "Read reviews from real lenders", d: "Only somebody whose loan was repaid, with both sides confirming it, can leave one. Ask about loans that went wrong too." },
      { key: "private", t: "Keep your finances private", d: "Operators never see your bank statements, documents or balances.", today: true },
    ],
  },
  operator: {
    title: "Build credibility. Expand your network. Grow your property business.",
    top: [
      { key: "funds", t: "Meet investors with proof of funds", d: "Before they can find you, each one has shown us who they are, and that the money was there on the day we looked." },
      { key: "record", t: "Build a track record people can check", d: "Your lenders confirm each repayment, so there is more than your word for it.", today: true },
      { key: "showcase", t: "Showcase your developments", d: "Plans, photos, costs, timeline and how you will repay, set out the way an investor reads them." },
      { key: "network", t: "Expand your capital network", d: "Reach investors beyond the people you already know." },
      { key: "repeat", t: "Build repeat investor relationships", d: "Keep lenders informed and the loan on record, so the next conversation starts further on.", today: true },
      { key: "fee", t: "One monthly fee, zero commission", d: "The price does not go up with the amount you borrow." },
    ],
    more: [
      { key: "time", t: "Spend less time on dead ends", d: "Investors who approach you have shown proof of funds, and can show you the areas, loan length and projects they look for. How much they could lend stays private." },
      { key: "profile", t: "Show your experience", d: "A profile with your past projects, the areas you work in and what you do best." },
      { key: "matching", t: "Be found by investors who fit", d: "Your project comes up for investors looking for its size, length, area and type." },
      { key: "talk", t: "Talk to investors directly", d: "Answer questions and share papers with somebody who has asked about your project." },
      { key: "reporting", t: "Update every investor at once", d: "Post progress and photos once for each building, not lender by lender.", today: true },
      { key: "manage", t: "Keep every loan in one place", d: "Repayment dates, balances still owed and what each investor has lent.", today: true },
      { key: "reviews", t: "Earn reviews from past lenders", d: "Only a lender whose loan was repaid, with both sides confirming it, can review you." },
      { key: "level", t: "Compete on your record", d: "Nobody can pay for a better check or a better repayment history.", today: true },
    ],
  },
};

/** What an investor goes through before they can find, name or contact an operator: the checks in verification.ts, and what they tell us about themselves. */
export const INVESTOR_CHECKS = [
  { t: "They show us", items: ["Photo identification", "Proof of funds", "Country and home address"] },
  { t: "We confirm", items: ["Email address", "Phone number"] },
  { t: "They tell us", items: ["How much they could lend", "Loan length", "Type of project", "Areas"] },
  { t: "We decide", items: ["Whether the rules let us accept them", "Whether the risk questions are answered"] },
] as const;
