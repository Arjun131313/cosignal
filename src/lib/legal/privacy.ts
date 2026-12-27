import type { LegalDocument } from ".";

export const PRIVACY: LegalDocument = {
  title: "Privacy notice",
  intro: "What we hold about you, why, who sees it and what you can ask us to do.",
  sections: [
    {
      title: "Who we are",
      body: [
        "Gablevest is run by [legal name of the company or person], [postal address]. We decide how your information is used, which makes us the controller in data protection law. Contact us about your information at [privacy email address]. Our registration number with the Information Commission (the ICO) is [number].",
        "Gablevest records what members tell us and what they confirm. We never hold money, set interest rates or sign agreements for anyone.",
      ],
    },
    {
      title: "What we collect and why",
      body: [
        {
          head: ["What", "Why", "Legal basis"],
          rows: [
            ["Your email address, password (kept only in scrambled form), two-step sign-in set-up and backup codes (scrambled)", "To open your account and keep it secure", "Our contract with you"],
            ["Your name, country, town, short bio and whether you are an investor, operator or builder. If you change your name while you have a loan record, the earlier one", "To run your profile, and so the other side of a loan knows who they are dealing with", "Our contract with you, and our and other members' legitimate interest in an accurate record"],
            ["If you ask for an invitation: your email address, whether you borrow or lend, and what you tell us", "To decide whether to invite you and to send you a code", "Our legitimate interest in answering people who ask to join"],
            ["If you join our email list: your email address, whether you joined as an investor or an operator, when you agreed and to which wording", "To send you news about Gablevest, at most once a month", "Your consent, which you can take back at any time"],
            ["The invitation you used, and who sent it", "To keep the beta to invited people and to spot made-up accounts", "Our legitimate interest in preventing fraud"],
            ["If you are an operator: your company's details, officers and filing history from Companies House, or your trading name, business address and the year you started", "To show members facts about your business", "Our legitimate interest in giving members reliable facts"],
            ["If you ask us to write to your company: its registered office, a scrambled copy of the code we post, and when you entered it. The letter gives your name to whoever opens the company's post", "To show members that you received our letter at the company", "Our legitimate interest in giving members reliable facts"],
            ["Pictures you add to your profile and listings, and any short address you choose for your profile", "To show to people who may see your profile or listing", "Our contract with you"],
            ["Past projects you add, with their figures, problems and photos", "To show on your profile, always marked as self-reported", "Our contract with you"],
            ["If you are an investor: your answers about experience, investor category, the range you might lend and the risks you have read, and what you look for", "So you can see where you stand. We do not assess you from them, and operators never see your answers", "[Legal basis for the investor answers, to be confirmed]"],
            ["Loan records you enter: title, amount, agreed rate, dates, steps, notes, updates, reviews and disputes", "To keep a record both sides can rely on", "Our contract with you, and our and other members' legitimate interest in a record that cannot be rewritten"],
            ["Messages you send to another member", "To deliver them", "Our contract with you"],
            ["Questions, complaints and contact form messages you send us, and our answers", "To answer you and put things right", "Our contract with you, or our legitimate interest in answering people who write to us"],
            ["Reports you make about something another member wrote, with a copy of what you reported", "To look into it", "Our legitimate interest in keeping members safe"],
            ["Checks for signs that both sides of a loan are linked, such as a shared surname", "To stop made-up track records", "Our legitimate interest in preventing fraud"],
            ["A log of important actions on your account, and any suspension with the reason", "Security, and to settle questions about what happened", "Our legitimate interest in keeping the service secure"],
          ],
        },
        "You need to give us your name, an email address and a password to have an account. Everything else is your choice, though some features will not work without it.",
        "We do not ask for passports, bank statements or card details. Please do not send them.",
      ],
    },
    {
      title: "Information about you that we get from others",
      body: [
        "If you are a director or officer of a company that a member links, we get your name, role and appointment dates from the public register at Companies House. If another member records a loan with you, they give us the details they enter. If a member reports something you wrote, we get a copy of it.",
      ],
    },
    {
      title: "Who sees it",
      body: [
        {
          bullets: [
            "Other members can see an operator's name, town, bio, pictures and business facts, once they have been approved or already deal with them. They do not see an investor's profile.",
            "The other side of a loan sees your name, any earlier name you used while the loan was on record, the record you share and your messages to them. If we suspend your account, they are told that it is paused, but not why.",
            "Once listings are open, investors we have approved can see an operator's loan record and past loans on the operator's profile, with rounded amounts and months, and counts from them when they search for or compare operators. A signed-in member with a track record link from the operator can see the record too. Lenders are never named.",
            "Our staff can see profiles, loan records, checks, and what you send to us, when they need to. Opening a member or a loan is logged. They cannot open your private messages, except one that somebody in the conversation reports.",
            "Companies that work for us: Supabase (database and sign-in, stored in London), Netlify (website hosting) and Resend (sends our emails).",
            "Authorities, where the law requires it.",
          ],
        },
        "We do not sell your information or use it for advertising.",
      ],
    },
    {
      title: "Sending information outside the UK",
      body: ["Our database is in London. Some of our suppliers are based in the United States or use companies there. Where your information leaves the UK, we rely on [the safeguard for each supplier, to be confirmed]. Ask us for a copy."],
    },
    {
      title: "How long we keep it",
      body: [
        {
          head: ["What", "How long"],
          rows: [
            ["Your account, profile, pictures, past projects and investor answers", "Until you close your account, which deletes them at once. Backups keep a copy for up to [backup period]"],
            ["Loan records, steps, updates, reviews and disputes", "[Six years, to be confirmed] after the loan ends"],
            ["Earlier names", "Until you close your account"],
            ["Letters to your company's registered office", "Until you close your account"],
            ["Messages about a loan", "[Six years, to be confirmed] after the loan ends"],
            ["Your request for an invitation", "Until you join with that address or we say no, and no longer than [6 months, to be confirmed] after you ask or, if we invite you, after we invite you. We may keep the email we send you for [period to be decided]"],
            ["Your place on our email list", "Up to [12 months, to be confirmed] after you join, or until you ask us to delete it"],
            ["Questions and contact form messages", "[12 months, to be confirmed] after we answer, or until you close your account"],
            ["Complaints", "[Six years, to be confirmed] after we answer. If you close your account we keep the complaint without your name"],
            ["Results of checks", "[12 months, to be confirmed] after the check runs out"],
            ["Security log", "[Two years, to be confirmed]"],
            ["Our sign-in supplier's own log, which can include your name and email address", "[Period to be decided]"],
            ["The name and number of a company you linked as an operator, and whether it had insolvency history, if you have shared loan records or entered a code from our letter", "[As long as those records]"],
          ],
        },
        "When you close your account, loan records that both sides joined stay, because they are the other person's record too. They show \"Former member\" in place of your name. Your data, in your account, lists everything that is kept and deleted before you decide.",
      ],
    },
    {
      title: "No decisions by computer alone",
      body: ["Our checks can mark a loan for review. While a review is open, the loan counts as self-reported on the track record. A person makes the decision, and you can ask us to look again."],
    },
    {
      title: "Your rights",
      body: [
        "You can ask us for a copy of your information, to correct it, delete it, limit how we use it, or pass it to you or another service in a common format. You can download a copy yourself from Your data in your account. Some rights depend on the reason we hold the information. We answer within one month.",
        "You have the right to object when we rely on our legitimate interests. Tell us, and we will stop unless we have a strong reason to continue.",
      ],
    },
    {
      title: "Complaints",
      body: ["Write to [privacy email address]. We will confirm we have your complaint within 30 days, look into it and tell you the outcome. You can also complain to the Information Commission (the ICO) at ico.org.uk/make-a-complaint."],
    },
    {
      title: "Cookies and storage",
      body: ["We use cookies only to keep you signed in and remember which role you are using. The demonstration saves what you type in your own browser and does not send it to us. We do not use advertising or tracking cookies."],
    },
    { title: "Changes", body: ["We will tell members before any important change. This version is dated [date]."] },
  ],
};
