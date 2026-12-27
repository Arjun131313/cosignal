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
      { key: "discover", t: "Discover vetted property operators", d: "We check who they are and the business behind them, and look into some of their past projects, before you can find them. It is not a credit check." },
      { key: "history", t: "Review repayment histories", d: "See which recorded loans came back on time, which ran late, and which the lender has confirmed." },
      { key: "compare", t: "Compare projects side by side", d: "Funding needed, security offered, borrowing against finished value and the plan to repay, all in one table." },
      { key: "match", t: "Get matches that fit you", d: "Tell us your amount, areas, loan length and type of project. We show you what fits, and point out what does not." },
      { key: "track", t: "Track progress and repayments", d: "Photos, updates, confirmed steps and every due date, all in one place.", today: true },
      { key: "free", t: "Free for investors", d: "No subscription today, and no introduction fee when we open.", today: true },
    ],
    more: [
      { key: "problems", t: "See problems before you decide", d: "A late repayment, default or dispute recorded here stays on the operator's record. Ask about loans that are not on it." },
      { key: "direct", t: "Deal with the operator directly", d: "Ask for an introduction. If the operator accepts, you talk to each other and we stay out of the negotiation." },
      { key: "terms", t: "Agree your own terms", d: "The interest, the repayment date and the contract are between you and the operator, each with your own solicitor. We take no part in it." },
      { key: "evidence", t: "Know who has confirmed each figure", d: "Each one is marked independently verified, confirmed by both sides or self-reported. We do not check loan documents yet, so the first label is not in use." },
      { key: "portfolio", t: "See all your loans together", d: "What you are still owed, which loans are open and when each one is due.", today: true },
      { key: "reviews", t: "Read reviews from real lenders", d: "Nobody can leave one until both sides have confirmed the repayment. Ask about the loans that went wrong too." },
      { key: "private", t: "Keep your finances private", d: "Operators never see your bank statements, documents or balances.", today: true },
    ],
  },
  operator: {
    title: "Build credibility. Expand your network. Grow your property business.",
    top: [
      { key: "funds", t: "Meet investors with proof of funds", d: "Before they can find you, each one has shown us who they are and that the money was there on the day we looked." },
      { key: "record", t: "Build a track record people can check", d: "Your lenders confirm each repayment, so an investor has more than your word for it.", today: true },
      { key: "showcase", t: "Showcase your developments", d: "Plans, photos, costs, timeline and how you will repay, laid out the way an investor reads them." },
      { key: "network", t: "Expand your capital network", d: "Put your projects in front of investors outside your own circle." },
      { key: "repeat", t: "Build repeat investor relationships", d: "Keep lenders informed and the loan on record, so the next conversation does not start from scratch.", today: true },
      { key: "fee", t: "One monthly fee, zero commission", d: "However much you borrow, we take no cut of it." },
    ],
    more: [
      { key: "time", t: "Spend less time on dead ends", d: "The investors who approach you have shown proof of funds, and can show you the areas, loan length and projects they want. How much they could lend stays private." },
      { key: "profile", t: "Show your experience", d: "Your past projects, the areas you know and the work you do best, on one page." },
      { key: "matching", t: "Be found by investors who fit", d: "Your project comes up when an investor is looking for its size, loan length, area and type." },
      { key: "talk", t: "Talk to investors directly", d: "Answer questions and share papers with somebody who has asked about your project." },
      { key: "reporting", t: "Update every investor at once", d: "Post progress and photos once for the building, instead of writing to each lender.", today: true },
      { key: "manage", t: "Keep every loan in one place", d: "Repayment dates, balances still owed and what each investor has lent.", today: true },
      { key: "reviews", t: "Earn reviews from past lenders", d: "A lender can review you once both sides have confirmed the repayment." },
      { key: "level", t: "Compete on your record", d: "Nobody can buy a better check or a better repayment history.", today: true },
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
