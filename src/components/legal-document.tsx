import type { Block, LegalDocument } from "@/lib/legal";

/** Marks [blanks] so nobody reads a draft as finished. */
function Text({ children }: { children: string }) {
  return children.split(/(\[[A-Za-z0-9][^\]]*\])/).map((part, i) => (i % 2 ? <mark key={i} className="rounded bg-amber-100 px-1 text-ink-900">{part}</mark> : part));
}

function Part({ block }: { block: Block }) {
  if (typeof block === "string") return <p><Text>{block}</Text></p>;
  if ("bullets" in block) return <ul className="list-disc space-y-1.5 pl-5 marker:text-ink-400">{block.bullets.map((t) => <li key={t}><Text>{t}</Text></li>)}</ul>;
  // On a phone each row becomes a short stack, so the page never scrolls sideways.
  return (
    <table className="block w-full text-left text-sm sm:table">
      <thead className="sr-only sm:not-sr-only sm:table-header-group">
        <tr>{block.head.map((h) => <th key={h} scope="col" className="border-b border-line py-2 pr-4 font-semibold text-ink-900">{h}</th>)}</tr>
      </thead>
      <tbody className="block sm:table-row-group">
        {block.rows.map((r) => (
          <tr key={r[0]} className="block border-b border-line py-3 sm:table-row sm:py-0">
            {r.map((cell, i) => <td key={i} className={`block align-top sm:table-cell sm:py-3 sm:pr-4 ${i ? "" : "font-medium text-ink-900"}`}><Text>{cell}</Text></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function LegalSections({ doc }: { doc: LegalDocument }) {
  return (
    <div className="max-w-3xl space-y-10">
      {doc.sections.map((s) => (
        <section key={s.title} className="space-y-3 text-ink-700">
          <h2 className="font-display text-xl text-ink-900">{s.title}</h2>
          {s.body.map((b, i) => <Part key={i} block={b} />)}
        </section>
      ))}
    </div>
  );
}
