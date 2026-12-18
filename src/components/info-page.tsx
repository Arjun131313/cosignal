/** Short titled sections for the About, Trust Centre and Support pages. */
export function InfoSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`h-${id}`} className="scroll-mt-6 border-t border-line py-8 first:border-t-0 first:pt-0">
      <h2 id={`h-${id}`} className="font-display text-[1.45rem] leading-tight text-ink-900">
        {title}
      </h2>
      <div className="mt-3 max-w-3xl space-y-3 text-ink-700">{children}</div>
    </section>
  );
}

export function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="max-w-[65ch] space-y-1.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2">
          <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-400" />
          {t}
        </li>
      ))}
    </ul>
  );
}

/** In-page contents for long pages, wraps on small screens. */
export function OnThisPage({ items }: { items: readonly { id: string; label: string }[] }) {
  return (
    <nav aria-label="On this page" className="mb-8">
      <ul className="flex flex-wrap gap-2 text-sm">
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`} className="inline-block rounded-md border border-line bg-white px-3 py-1.5 text-ink-700 hover:border-ink-400 hover:text-ink-900">
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
