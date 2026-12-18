import Link from "next/link";
import { ArrowRight, BadgeCheck, Building2, Eye, FileCheck2, Handshake, KeyRound, Landmark, Lock, ScanFace, Search, ShieldCheck, Users } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { isSupabaseConfigured } from "@/lib/env";
import { FOUNDING_PLACES, PLANS } from "@/lib/pricing";
import { DEVELOPMENTS, OPERATORS, averageRating, compactPounds, operatorBySlug, sumEvidence } from "@/lib/marketplace";
import { PublicPage } from "@/components/site-chrome";
import { SetupNotice } from "@/components/setup-notice";
import { DevelopmentCard, OperatorCard } from "@/components/market/cards";
import { Avatar, EvidenceBadge, Photo, Stars } from "@/components/market/primitives";
import { MarketplaceTeaser } from "@/components/market/home-teaser";
import { UkMap } from "@/components/market/uk-map";
import { DiscoveryWaitlistForm } from "./discover/forms";

const FEATURED_OPERATORS = ["fernhollow", "larchmere", "ashgrove-vale", "harbourline"];
const FEATURED_DEVELOPMENTS = ["greenwich-twelve-apartments", "gateshead-bank-to-flats", "sneinton-seven-bed-hmo"];

const STEPS = [
  { icon: Search, t: "Discover", d: "Browse operators and developments by strategy, location and a track record split into self-reported, confirmed by both sides and independently verified." },
  { icon: ScanFace, t: "Check", d: "Every operator passes identity, Companies House, director, insolvency and charges checks. Each check says what it covered and what it did not." },
  { icon: Handshake, t: "Agree privately", d: "Investor and operator agree terms between themselves with their own solicitors. We never set rates, hold money or sign anything." },
  { icon: KeyRound, t: "Track together", d: "Every milestone, from funds sent to capital repaid, counts only when both sides confirm it. Delays and disputes stay on the record for good." },
];

const OPERATOR_CHECKS = ["Identity", "Companies House", "Directorships", "Insolvency", "Project evidence", "Repayment evidence", "References", "Registered charges"];
const INVESTOR_CHECKS = ["Identity", "Email and phone", "Country of residence", "Declared capital", "Proof of funds", "Preferences", "Eligibility"];

const FAQ = [
  {
    q: "Is this live?",
    a: "Not yet. The marketplace runs in demonstration mode with fictional operators, developments and figures. Introductions and investment are switched off for real users until specialist regulatory advice says how they can be offered lawfully.",
  },
  {
    q: `Does ${BRAND} lend, hold money or set rates?`,
    a: "No. We never hold or move money, set or show interest rates, or sign agreements. Investors and operators agree terms privately with their own advisers.",
  },
  {
    q: "What stops an operator making up a track record?",
    a: "Figures are split by how we know them. Loans count as confirmed only when the investor confirms them on their own account. We compare registered charges with recorded loans, flag related parties and accept reviews only from the other side of a confirmed loan.",
  },
  {
    q: "Can operators see my financial documents?",
    a: "No. Proof of funds and identity documents go to a specialist provider. Operators see only that a check passed, never the documents, balances or account details.",
  },
  {
    q: "Who can invest?",
    a: "Before anything goes live we will take legal advice on who can be shown opportunities, which is likely to involve eligibility checks such as high net worth or sophisticated investor status. Lending to property projects can lose some or all of your money.",
  },
  {
    q: "How much does it cost?",
    a: `Free for capital investors. Operators pay a flat monthly fee from £40 for the first ${FOUNDING_PLACES}. No commission and no completion fees.`,
  },
];

export default function Home() {
  const configured = isSupabaseConfigured();
  const fern = operatorBySlug("fernhollow")!;
  const hero = DEVELOPMENTS.find((d) => d.slug === "greenwich-twelve-apartments") ?? DEVELOPMENTS[0];
  // The floating card shows the operator of the development in the hero, never a different one.
  const heroOperator = operatorBySlug(hero.operatorSlug)!;
  const repaid = OPERATORS.reduce((s, o) => s + o.repaid.both + o.repaid.verified, 0);
  const totalRaised = OPERATORS.reduce((s, o) => s + sumEvidence(o.raised), 0);

  return (
    <PublicPage tone="dark">
      {/* 1. Hero */}
      <section className="relative overflow-hidden bg-night text-white">
        <div className="absolute inset-0 opacity-35">
          <Photo stem="street-islington" alt="" size="lg" priority />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-night via-night/90 to-night/40" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-6 pb-20 pt-14 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pb-28 lg:pt-20">
          <div className="rise">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brick-500">The property investment network</p>
            <h1 className="mt-4 font-serif text-[2.9rem] leading-[1.02] tracking-[-0.01em] sm:text-[4rem] lg:text-[4.6rem]">Connecting property expertise with private capital.</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
              Discover experienced property operators, explore their track records and build meaningful investment relationships through a
              transparent property network.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/marketplace" className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 font-semibold text-night hover:bg-paper">
                Explore the marketplace <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/for-operators" className="inline-flex h-12 items-center rounded-full px-6 font-semibold text-white ring-1 ring-inset ring-white/30 hover:bg-white/10">
                I&rsquo;m an operator
              </Link>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/15 pt-6">
              <div>
                <dt className="text-xs text-white/60">Operators</dt>
                <dd className="num font-display text-2xl">{OPERATORS.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-white/60">Developments</dt>
                <dd className="num font-display text-2xl">{DEVELOPMENTS.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-white/60">Repaid, confirmed or verified</dt>
                <dd className="num font-display text-2xl">{compactPounds(repaid)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-white/50">All fictional, for demonstration.</p>
          </div>

          {/* Product collage */}
          <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden="true">
            <div className="rise rise-1 overflow-hidden rounded-2xl bg-white text-ink-900 shadow-[var(--shadow-lift)]">
              <div className="relative aspect-[16/10]">
                <Photo stem={hero.photos[0]} alt="" priority />
                {/* Operator card sits inside the photo so it never covers the listing's title or figures. */}
                <div data-testid="hero-operator-card" className="rise rise-2 absolute bottom-3 left-3 hidden w-60 rounded-xl bg-white/95 p-3.5 text-ink-900 shadow-[var(--shadow-lift)] backdrop-blur sm:block">
                  <div className="flex items-center gap-3">
                    <Avatar operator={heroOperator} size={36} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{heroOperator.lead.name}</p>
                      <p className="truncate text-xs text-ink-500">{heroOperator.company}</p>
                    </div>
                  </div>
                  <p className="num mt-2.5 text-sm">
                    <b>
                      {heroOperator.repaidOnTime} of {heroOperator.loansDue}
                    </b>{" "}
                    loans repaid on time
                  </p>
                  <div className="mt-1.5">
                    <EvidenceBadge evidence="both" />
                  </div>
                </div>
              </div>
              <div className="p-5">
                <p className="text-xs text-ink-500">
                  {hero.strategy} · {hero.place.area}, {hero.place.town}
                </p>
                <p className="mt-0.5 font-semibold">{hero.title}</p>
                <div className="num mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-sm">
                  <span>
                    <span className="block text-xs text-ink-500">Funding need</span>
                    <b>{compactPounds(hero.fundingRequired)}</b>
                  </span>
                  <span>
                    <span className="block text-xs text-ink-500">Duration</span>
                    <b>{hero.durationMonths} months</b>
                  </span>
                  <span>
                    <span className="block text-xs text-ink-500">Security</span>
                    <b>1st charge</b>
                  </span>
                </div>
              </div>
            </div>
            <div className="rise rise-3 absolute -right-3 -top-5 hidden items-center gap-2 rounded-full bg-white px-3.5 py-2 text-sm font-medium text-ink-900 shadow-[var(--shadow-lift)] sm:flex">
              <BadgeCheck size={16} className="text-sky-600" /> Companies House checked
            </div>
          </div>
        </div>
      </section>

      {!configured && (
        <div className="mx-auto max-w-7xl px-6 pt-6">
          <SetupNotice />
        </div>
      )}

      {/* 2. Pathways */}
      <section aria-labelledby="h-paths" className="mx-auto max-w-7xl px-6 py-20">
        <h2 id="h-paths" className="sr-only">
          Two ways in
        </h2>
        <div className="grid gap-6 md:grid-cols-2">
          <Pathway
            photo="living-window"
            eyebrow="For capital investors"
            title="Back operators you can actually check"
            points={["See what an operator has delivered, not what they claim", "Every figure labelled self-reported, confirmed or verified", "Your documents and balances are never shown to operators"]}
            href="/for-lenders"
            cta="How it works for investors"
          />
          <Pathway
            photo="reno-scaffold"
            eyebrow="For operators and developers"
            title="Turn your track record into your strongest pitch"
            points={["A profile investors can verify, with before-and-after proof", "Show live developments and monthly updates", "Flat monthly fee. No commission, ever"]}
            href="/for-operators"
            cta="How it works for operators"
          />
        </div>
      </section>

      {/* 3. Interactive marketplace demo */}
      <section aria-labelledby="h-try" className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHead id="h-try" eyebrow="Try it" title="Browse the marketplace" sub="This is the real interface with fictional data. Pick a strategy." />
          <MarketplaceTeaser />
        </div>
      </section>

      {/* 4. Featured operators */}
      <section aria-labelledby="h-ops" className="mx-auto max-w-7xl px-6 py-20">
        <SectionHead
          id="h-ops"
          eyebrow="Featured operators"
          title="Track records you can read in seconds"
          sub="Repayments, delays, defaults and disputes, side by side. Negative history can never be deleted."
          link={{ href: "/marketplace?tab=operators", label: "All operators" }}
        />
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURED_OPERATORS.map((s) => (
            <li key={s}>
              <OperatorCard o={operatorBySlug(s)!} />
            </li>
          ))}
        </ul>
      </section>

      {/* 5. Featured developments */}
      <section aria-labelledby="h-devs" className="mx-auto max-w-7xl px-6 pb-20">
        <SectionHead
          id="h-devs"
          eyebrow="Featured developments"
          title="Every number adds up"
          sub="Cost stack, funding need, loan to value, downside scenarios and risks on every listing. No headline rates, ever."
          link={{ href: "/marketplace", label: "All developments" }}
        />
        <ul className="grid gap-5 md:grid-cols-3">
          {FEATURED_DEVELOPMENTS.map((s) => {
            const d = DEVELOPMENTS.find((x) => x.slug === s)!;
            return (
              <li key={s}>
                <DevelopmentCard d={d} />
              </li>
            );
          })}
        </ul>
      </section>

      {/* 6. Map */}
      <section aria-labelledby="h-map" className="bg-night py-20 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHead id="h-map" eyebrow="Across the UK" title="Operators from Glasgow to the Isle of Wight" sub="Hover or tab through the pins. Every location here is fictional." dark />
          <UkMap developments={DEVELOPMENTS} tone="dark" />
        </div>
      </section>

      {/* 7. How it works */}
      <section id="how" aria-labelledby="h-how" className="mx-auto max-w-7xl scroll-mt-6 px-6 py-20">
        <SectionHead id="h-how" eyebrow="How it works" title="Discover. Check. Agree privately. Track together." />
        <ol className="grid gap-5 md:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.t} className="rounded-[var(--radius-card)] border border-line bg-white p-6">
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-brick-50 text-brick-600">
                  <s.icon size={20} aria-hidden="true" />
                </span>
                <span className="num font-display text-3xl text-ink-200">{i + 1}</span>
              </div>
              <h3 className="mt-5 font-semibold text-ink-900">{s.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-700">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 8. Verification and security */}
      <section id="checks" aria-labelledby="h-checks" className="scroll-mt-6 bg-white py-20">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHead
            id="h-checks"
            eyebrow="Verification and security"
            title="Every badge says what was checked, and what it doesn't mean"
            sub="No check is a credit check, a guarantee or an audit. Nobody can pay for a better result."
          />
          <div className="grid gap-6 lg:grid-cols-3">
            <CheckList icon={Building2} title="Operator checks" items={OPERATOR_CHECKS} note="Charges registered at Companies House are compared with loans recorded here, so hidden borrowing shows up." />
            <CheckList icon={Users} title="Investor checks (before any introduction)" items={INVESTOR_CHECKS} note="Proof of funds goes to a specialist provider. Operators only ever see that a check passed." />
            <div className="rounded-[var(--radius-card)] bg-night p-6 text-white">
              <p className="flex items-center gap-2 font-semibold">
                <ShieldCheck size={18} aria-hidden="true" /> How we protect the record
              </p>
              <ul className="mt-4 space-y-3 text-sm text-white/80">
                <Li icon={KeyRound}>Two-step sign-in required for operators and staff</Li>
                <Li icon={Lock}>Each member sees only their own records, enforced in the database</Li>
                <Li icon={FileCheck2}>An append-only audit log of every significant action</Li>
                <Li icon={Eye}>Reviews only from the other side of a confirmed loan</Li>
                <Li icon={Landmark}>We never hold or move money</Li>
              </ul>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-line bg-paper p-5 text-sm text-ink-700">
            <span className="font-semibold text-ink-900">Three kinds of figure:</span>
            <EvidenceBadge evidence="verified" />
            <EvidenceBadge evidence="both" />
            <EvidenceBadge evidence="self" />
            <span>shown beside every number, never blended into one total.</span>
          </div>
        </div>
      </section>

      {/* 9. Pricing */}
      <section aria-labelledby="h-price" className="mx-auto max-w-7xl px-6 py-20">
        <SectionHead id="h-price" eyebrow="Pricing" title="Free for investors. A flat fee for operators." sub="No commission. No completion fees. No paying for a better score." link={{ href: "/pricing", label: "Full pricing" }} />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PLANS.map((p) => (
            <li key={p.id} className={p.id === "founding" ? "rounded-[var(--radius-card)] bg-night p-5 text-white" : "rounded-[var(--radius-card)] border border-line bg-white p-5"}>
              <p className="text-sm font-semibold">{p.name}</p>
              <p className="num mt-3 font-display text-3xl">
                {p.monthlyPounds === 0 ? "Free" : `£${p.monthlyPounds}`}
                {p.monthlyPounds > 0 && <span className={`text-sm font-normal ${p.id === "founding" ? "text-white/70" : "text-ink-500"}`}> /month</span>}
              </p>
              <p className={`mt-2 text-xs ${p.id === "founding" ? "text-white/75" : "text-ink-600"}`}>{p.id === "founding" ? `First ${FOUNDING_PLACES}, kept while subscribed` : p.who}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 10. FAQ */}
      <section aria-labelledby="h-faq" className="bg-white py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 lg:grid-cols-[1fr_2fr]">
          <SectionHead id="h-faq" eyebrow="Questions" title="The honest answers" />
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink-900">
                  {f.q}
                  <span aria-hidden="true" className="text-xl text-ink-400 transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2 leading-relaxed text-ink-700">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Regulation and call to action */}
      <section id="regulation" aria-labelledby="h-reg" className="mx-auto max-w-7xl scroll-mt-6 px-6 py-20">
        <div className="grid gap-8 overflow-hidden rounded-[1.5rem] bg-night text-white lg:grid-cols-[1.2fr_1fr]">
          <div className="p-8 sm:p-12">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brick-500">Demonstration mode</p>
            <h2 id="h-reg" className="mt-3 font-serif text-[2.4rem] leading-[1.05] sm:text-[3rem]">
              Built in the open. Switched on only when it&rsquo;s lawful.
            </h2>
            <p className="mt-5 max-w-lg text-white/80">
              Introducing investors to property borrowers is regulated in the UK. Until a specialist solicitor has advised in writing, every
              operator, development and figure in the marketplace is fictional and introductions are switched off. Loan records, two-key
              milestones and messages already work for loans you have arranged yourselves.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-sm">
              <Link href="/demo/investor" className="inline-flex h-11 items-center rounded-full bg-white px-5 font-semibold text-night hover:bg-paper">
                See the investor dashboard
              </Link>
              <Link href="/demo/operator" className="inline-flex h-11 items-center rounded-full px-5 font-semibold ring-1 ring-inset ring-white/30 hover:bg-white/10">
                See the operator dashboard
              </Link>
            </div>
          </div>
          <div id="pilot" className="scroll-mt-6 bg-white p-8 text-ink-900 sm:p-10">
            <h3 className="font-display text-xl">Join the founding pilot</h3>
            <p className="mt-1 text-sm text-ink-700">
              We&rsquo;ll email you once if introductions open. {FOUNDING_PLACES} founding operator places at £40 a month.
            </p>
            <div className="mt-5">
              <DiscoveryWaitlistForm />
            </div>
          </div>
        </div>
        <div className="mt-6 flex items-center gap-3 text-sm text-ink-600">
          <Stars value={averageRating(fern)} size={13} />
          <span>Reviews come only from the other side of a loan both parties confirmed. Total borrowing recorded in the demonstration, including loans still running and self-reported figures: {compactPounds(totalRaised)}. Of that, {compactPounds(repaid)} has been repaid and confirmed by both sides or independently verified.</span>
        </div>
      </section>
    </PublicPage>
  );
}

function SectionHead({ id, eyebrow, title, sub, link, dark }: { id: string; eyebrow: string; title: string; sub?: string; link?: { href: string; label: string }; dark?: boolean }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <p className={`text-sm font-semibold uppercase tracking-[0.12em] ${dark ? "text-brick-500" : "text-brick-600"}`}>{eyebrow}</p>
        <h2 id={id} className={`mt-2 font-display text-[1.9rem] leading-tight sm:text-[2.4rem] ${dark ? "text-white" : "text-ink-900"}`}>
          {title}
        </h2>
        {sub && <p className={`mt-2 ${dark ? "text-white/70" : "text-ink-700"}`}>{sub}</p>}
      </div>
      {link && (
        <Link href={link.href} className={`inline-flex items-center gap-1 text-sm font-semibold hover:underline ${dark ? "text-white" : "text-ink-900"}`}>
          {link.label} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function Pathway({ photo, eyebrow, title, points, href, cta }: { photo: string; eyebrow: string; title: string; points: string[]; href: string; cta: string }) {
  return (
    <article className="lift group relative overflow-hidden rounded-[1.5rem] bg-night text-white">
      <div className="absolute inset-0 opacity-45 transition-opacity group-hover:opacity-55">
        <Photo stem={photo} alt="" />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-night via-night/80 to-night/20" />
      <div className="relative flex min-h-[26rem] flex-col justify-end p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-brick-500">{eyebrow}</p>
        <h3 className="mt-2 font-serif text-[2.1rem] leading-[1.05]">{title}</h3>
        <ul className="mt-4 space-y-1.5 text-sm text-white/80">
          {points.map((p) => (
            <li key={p} className="flex gap-2">
              <BadgeCheck size={16} className="mt-0.5 shrink-0 text-white/60" aria-hidden="true" />
              {p}
            </li>
          ))}
        </ul>
        <Link href={href} className="mt-6 inline-flex items-center gap-1 font-semibold after:absolute after:inset-0">
          {cta} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function CheckList({ icon: Icon, title, items, note }: { icon: typeof Building2; title: string; items: string[]; note: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-paper p-6">
      <p className="flex items-center gap-2 font-semibold text-ink-900">
        <Icon size={18} aria-hidden="true" /> {title}
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-ink-800">
        {items.map((i) => (
          <li key={i} className="flex items-center gap-1.5">
            <BadgeCheck size={14} className="text-sky-600" aria-hidden="true" />
            {i}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-ink-600">{note}</p>
    </div>
  );
}

function Li({ icon: Icon, children }: { icon: typeof Lock; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <Icon size={16} className="mt-0.5 shrink-0 text-white/60" aria-hidden="true" />
      {children}
    </li>
  );
}
