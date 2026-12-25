"use client";

import Link from "next/link";
import { formatDate } from "@/lib/format";
import { ALWAYS_ON, FREQUENCIES, NOTICE_KINDS, arrange, investorNotices, type Frequency, type Notice, type NoticeKind } from "@/lib/follow-up";
import { cx } from "@/components/ui";
import { setFollowUp, useFollowUp } from "./follow-up-store";
import { usePreferences } from "./preferences-store";

/** One list of everything that happened, arranged the way the investor chose. */
export function NoticeCentre() {
  const { choices, read } = useFollowUp();
  const all = investorNotices(usePreferences());
  const groups = arrange(all, choices);
  const unread = groups.flatMap((g) => g.items).filter((n) => !read.includes(n.id));
  const mark = (ids: string[]) => setFollowUp((s) => ({ ...s, read: Array.from(new Set([...s.read, ...ids])) }));
  const line = (n: Notice) => (
    <Link href={n.href} onClick={() => mark([n.id])} className={cx("hover:underline", read.includes(n.id) ? "text-ink-600" : "font-medium text-ink-900")}>
      {!read.includes(n.id) && <span className="sr-only">Unread: </span>}
      {n.text}
    </Link>
  );
  return (
    <div data-testid="notices">
      <div className="flex items-center justify-between gap-4 text-sm">
        <p role="status" className="text-ink-700">
          {unread.length ? `${unread.length} unread` : "All read"}
        </p>
        {unread.length > 0 && (
          <button type="button" onClick={() => mark(unread.map((n) => n.id))} className="min-h-9 text-ink-900 underline underline-offset-2">
            Mark all as read
          </button>
        )}
      </div>
      <ul className="mt-2 divide-y divide-line border-y border-line text-sm">
        {groups.map((g) => (
          <li key={g.id} className="py-3">
            {g.title ? (
              <>
                <p className="font-semibold text-ink-900">{g.title}</p>
                <ul className="mt-1 space-y-1">
                  {g.items.map((n) => (
                    <li key={n.id}>{line(n)}</li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                {line(g.items[0])}
                <span className="block text-xs text-ink-500">{formatDate(g.date)}</span>
              </>
            )}
          </li>
        ))}
      </ul>
      <details className="fold mt-3">
        <summary>Choose what you hear about</summary>
        <div className="mt-2 max-w-xl divide-y divide-line border-y border-line text-sm">
          {(Object.keys(NOTICE_KINDS) as NoticeKind[]).map((k) => (
            <label key={k} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center sm:gap-6">
              <span className="text-ink-900">
                {NOTICE_KINDS[k]}
                {ALWAYS_ON.includes(k) && <span className="block text-ink-600">Cannot be switched off.</span>}
              </span>
              <select className="control" value={choices[k]} onChange={(e) => setFollowUp((s) => ({ ...s, choices: { ...s.choices, [k]: e.target.value as Frequency } }))}>
                {(Object.keys(FREQUENCIES) as Frequency[])
                  .filter((f) => f !== "off" || !ALWAYS_ON.includes(k))
                  .map((f) => (
                    <option key={f} value={f}>
                      {FREQUENCIES[f]}
                    </option>
                  ))}
              </select>
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-ink-600">These change the list above. There are no emails or texts yet.</p>
      </details>
    </div>
  );
}
