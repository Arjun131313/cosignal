import type { LegalDocument } from ".";

/** A plain-English starting point for the solicitor, describing what the service does today. It takes no legal position. */
export const TERMS: LegalDocument = {
  title: "Member terms",
  intro: "What we do, what we do not do, and what we ask of each other.",
  sections: [
    { title: "Who these terms are between", body: ["These terms are between you and [legal name of the company or person], [postal address], company number [number]. You accept them when you open an account."] },
    {
      title: "What Gablevest does",
      body: [
        "Gablevest is a record-keeping service. Two people who have agreed a property loan between themselves can each record its terms, confirm or dispute each step, post updates, send each other messages and leave a review.",
        "During the private beta you need an invitation, and the service is for loans you have already agreed elsewhere. Listings and introductions are switched off.",
      ],
    },
    {
      title: "What Gablevest does not do",
      body: [
        {
          bullets: [
            "We never hold, move or collect money.",
            "We do not arrange loans, set terms or interest, or prepare or sign agreements.",
            "We do not give financial, legal or tax advice, or recommend any person or loan.",
            "We do not check that what members record is true. We show who recorded it and whether the other side confirmed it.",
            "None of our checks is a credit check, a guarantee or a sign that a loan is safe.",
          ],
        },
        "Lending to property projects can lose some or all of the money lent. Get independent legal and financial advice before you lend or borrow. [Regulatory wording, to be settled with the solicitor]",
      ],
    },
    {
      title: "Your account",
      body: [
        {
          bullets: [
            "You must be 18 or over and use your real name.",
            "Have one account, for yourself. Do not let anyone else use it.",
            "Keep your password and backup codes safe, and tell us if you think someone else has them. Operators must use two-step sign-in.",
            "Link a company only if you are allowed to act for it.",
          ],
        },
      ],
    },
    {
      title: "What you record",
      body: [
        "Record only what you believe is true. Do not record a loan that does not exist, or confirm a step that has not happened.",
        "A record is shared. You can correct your own terms and add to the history, but neither side, nor our staff, can change or delete what was recorded. The one exception is wording that staff remove after a report, and the record says when that has happened.",
        "The record is not the loan agreement. If they differ, [which one counts, to be confirmed by the solicitor].",
      ],
    },
    {
      title: "How to treat other people",
      body: [
        {
          bullets: [
            "Do not mislead, threaten or harass anyone.",
            "Do not post anything unlawful, or other people's private details.",
            "Do not send bank details, passwords or identity documents through Gablevest.",
            "Do not promise returns, or use Gablevest to advertise an investment to the public.",
            "Write reviews only about a loan you were part of, and keep them honest.",
          ],
        },
        "What you write stays yours. You let us store it and show it to the people described in the privacy notice, so that the service works.",
      ],
    },
    {
      title: "Disputes between members",
      body: ["If you and the other side disagree, you can each say so on the record and ask our staff for help. We can explain what the record shows. We do not decide who is right, and we cannot recover money. Using Gablevest does not take away your right to go to court."],
    },
    {
      title: "Suspending or closing an account",
      body: [
        "You can close your account at any time from Your data. It is immediate and cannot be undone. Loan records the other side shares stay, without your name.",
        "We can suspend an account if we have good reason to think these terms have been broken, or to protect other members. You can ask us to look at it again, and for a copy of your information. [Notice and appeal, to be confirmed by the solicitor]",
      ],
    },
    { title: "Price", body: ["[Whether the private beta is free, and the price, billing and cancellation terms before anyone is charged]"] },
    { title: "If something goes wrong", body: ["We aim to keep Gablevest working and accurate, but it is a beta and may be unavailable at times. Keep your own copies of anything important.", "[What we are and are not responsible for, to be written by the solicitor. Nothing here may limit rights that the law says cannot be limited]"] },
    { title: "Complaints", body: ["Use Help and complaints in your account, or the Contact page. [Response times and any outside complaints body]"] },
    { title: "Changes and the law", body: ["We will tell you before we change these terms in a way that matters, and you can close your account if you do not agree. These terms are under the law of [England and Wales, to be confirmed]. This version is dated [date]."] },
  ],
};
