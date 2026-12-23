import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { loadSetup } from "@/lib/setup-facts";
import { START_PATH, type SetupStep } from "@/lib/setup";
import { buttonClass, cx } from "./ui";

/** Numbered steps. The next one to do stands out; finished ones step back. */
export function SetupSteps({ steps, nextKey, label, numbered = true, brief = false }: { steps: readonly SetupStep[]; nextKey?: SetupStep["key"]; label: string; numbered?: boolean; /** Explain only the next step. The full list is on the Getting started page. */ brief?: boolean }) {
  return (
    <ol className="divide-y divide-line" aria-label={label}>
      {steps.map((s, i) => {
        const isNext = s.key === nextKey;
        return (
          <li key={s.key} className="flex gap-4 py-5 first:pt-0 last:pb-0">
            {(numbered || s.done) && (
              <span
                className={cx(
                  "num mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold",
                  s.done || isNext ? "bg-ink-900 text-white" : "text-ink-700 ring-1 ring-inset ring-ink-300",
                )}
                aria-hidden="true"
              >
                {s.done ? <Check size={15} strokeWidth={2.5} /> : i + 1}
              </span>
            )}
            <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-6">
              <div className="min-w-0">
                <h3 className="font-semibold text-ink-900">
                  {s.title}
                  {s.done && <span className="font-normal text-ink-500">, done</span>}
                </h3>
                {!s.done && (isNext || !brief) && (
                  <>
                    <p className="mt-1 max-w-[60ch] text-sm text-ink-700">{s.why}</p>
                    <p className="mt-2 max-w-[60ch] text-sm text-ink-700">
                      <span className="font-semibold text-ink-900">What you need: </span>
                      {s.need}
                    </p>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
                {s.done ? (
                  <Link href={s.href} className="text-sm text-ink-700 underline underline-offset-4">
                    Review<span className="sr-only">: {s.title}</span>
                  </Link>
                ) : (
                  <>
                    <Link href={s.href} className={buttonClass(isNext ? "primary" : "secondary", "md")}>
                      {s.action}
                    </Link>
                    {s.key === "loan" && (
                      <Link href="/app/deals/join" className={buttonClass("secondary", "md")}>
                        Join with a code
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Shown on a set-up page once its own step is done, so nobody has to find the way back. */
export async function NextSetupStep({ after }: { after: SetupStep["key"] }) {
  const setup = await loadSetup();
  if (!setup?.progress.next || !setup.steps.some((s) => s.key === after && s.done)) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-paper p-4 text-sm">
      <p>
        <span className="font-semibold text-ink-900">Next: {setup.progress.next.title.toLowerCase()}.</span>{" "}
        <Link href={START_PATH} className="text-ink-700 underline underline-offset-4">
          See every step
        </Link>
      </p>
      <Link href={setup.progress.next.href} className={buttonClass("primary", "sm")}>
        Continue <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </div>
  );
}
