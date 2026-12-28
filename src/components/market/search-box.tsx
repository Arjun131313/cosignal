"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Building2, Clock, Hammer, MapPin, Search, UserRound, X } from "lucide-react";
import { searchSuggestions, type SearchSuggestion, type SearchTab, type SuggestionGroup } from "@/lib/marketplace";
import { clearSaved, recordTyped, useSaved } from "./saved-store";
import { cx } from "../ui";

const ICONS: Record<SuggestionGroup | "Recent searches", typeof Search> = { "Recent searches": Clock, "Kinds of project": Hammer, Places: MapPin, Operators: UserRound, Developments: Building2 };

const CLEAR = "clear-recent";

type Row = Omit<SearchSuggestion, "group"> & { group: SuggestionGroup | "Recent searches"; words?: string };

/**
 * The marketplace search box. Suggestions open as somebody types and can be
 * used with the arrow keys. Nothing is chosen until they choose it, so Enter
 * always searches for exactly what was typed.
 */
export function SearchBox({
  id,
  value,
  onType,
  onPick,
  onEnter,
  tab,
  name,
  placeholder,
  className,
  inputClass,
  listClass,
  onClear,
}: {
  id?: string;
  value: string;
  onType: (q: string) => void;
  onPick: (s: { href: string; filters?: SearchSuggestion["filters"]; words?: string }) => void;
  onEnter?: () => void;
  tab: SearchTab;
  /** The form field, where the box sits in a plain form. */
  name?: string;
  placeholder: string;
  className?: string;
  inputClass: string;
  listClass?: string;
  onClear?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const own = useId();
  const input = useRef<HTMLInputElement>(null);
  const typed = useSaved().typed;

  const rows = useMemo<Row[]>(() => {
    if (!open) return [];
    const recent: Row[] = value.trim() ? [] : typed.slice(0, 3).map((w) => ({ group: "Recent searches", key: `r:${w}`, label: w, hint: "", href: `/marketplace?${new URLSearchParams({ q: w, ...(tab === "developments" ? { tab } : {}) })}`, words: w }));
    if (recent.length) recent.push({ group: "Recent searches", key: CLEAR, label: "Clear recent searches", hint: "", href: "" });
    return [...recent, ...searchSuggestions(value, tab)];
  }, [open, value, tab, typed]);
  const shown = open && rows.length > 0;

  const close = () => {
    setOpen(false);
    setAt(-1);
  };
  const pick = (r: Row) => {
    if (r.key === CLEAR) {
      setAt(-1);
      return clearSaved("typed");
    }
    if (value.trim()) recordTyped(value);
    close();
    input.current?.blur();
    onPick(r);
  };

  return (
    <div
      className={cx("relative", className)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <input
        ref={input}
        id={id}
        name={name}
        type="search"
        role="combobox"
        aria-expanded={shown}
        aria-controls={`${own}-list`}
        aria-autocomplete="list"
        aria-activedescendant={shown && at >= 0 ? `${own}-${at}` : undefined}
        autoComplete="off"
        maxLength={80}
        value={value}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          onType(e.target.value);
          setOpen(true);
          setAt(-1);
        }}
        onKeyDown={(e) => {
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && (shown || !open)) {
            e.preventDefault();
            if (!open) return setOpen(true);
            // One step past either end returns to what was typed.
            const span = rows.length + 1;
            const next = ((at + 1 + (e.key === "ArrowDown" ? 1 : -1) + span) % span) - 1;
            setAt(next);
            document.getElementById(`${own}-${next}`)?.scrollIntoView({ block: "nearest" });
          } else if (e.key === "Escape" && shown) {
            e.preventDefault();
            close();
          } else if (e.key === "Enter") {
            if (shown && rows[at]) {
              e.preventDefault();
              pick(rows[at]);
            } else {
              recordTyped(value);
              close();
              onEnter?.();
            }
          }
        }}
        className={cx("[&::-webkit-search-cancel-button]:hidden", inputClass)}
      />
      {value && onClear && (
        <button
          type="button"
          aria-label="Clear the search"
          onClick={() => {
            onClear();
            input.current?.focus();
          }}
          className="absolute right-2.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-ink-600 hover:bg-ink-100 hover:text-ink-900"
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
      <ul
        id={`${own}-list`}
        role="listbox"
        aria-label="Search suggestions"
        hidden={!shown}
        className={cx("panel-in absolute left-0 top-full z-30 mt-2 max-h-[min(27rem,60vh)] w-full overflow-y-auto rounded-xl border border-line bg-white p-2 text-left shadow-[var(--shadow-lift)]", listClass)}
      >
        {rows.map((r, i) => {
          const Icon = r.key === CLEAR ? X : ICONS[r.group];
          return (
            <li key={r.key} role="presentation">
              {r.group !== rows[i - 1]?.group && (
                <p role="presentation" className={cx("px-3 pb-1 text-sm font-semibold text-ink-900", i ? "mt-1 border-t border-line pt-3" : "pt-1.5")}>
                  {r.group}
                </p>
              )}
              <div
                id={`${own}-${i}`}
                role="option"
                aria-selected={i === at}
                // Keep the focus in the box, so the list does not close before the press lands.
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => i !== at && setAt(i)}
                onClick={() => pick(r)}
                className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2", i === at && "bg-ink-100")}
              >
                <Icon size={17} aria-hidden="true" className="shrink-0 text-ink-500" />
                <span className="min-w-0 flex-1 truncate font-medium text-ink-900">{r.label}</span>
                {r.hint && <span className="shrink-0 text-sm text-ink-600 max-sm:max-w-[45%] max-sm:truncate">{r.hint}</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
