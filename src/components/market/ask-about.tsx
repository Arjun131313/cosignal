"use client";

import Link from "next/link";
import { useState } from "react";
import { compactPounds, placeLabel, securityShort, type Development } from "@/lib/marketplace";
import { DemoActionButton } from "./actions";
import { buttonClass, cx } from "../ui";

/** Choose which open project to ask about, then ask. Always the demonstration dialog: nothing is sent. */
export function AskAbout({ projects }: { projects: Development[] }) {
  const [slug, setSlug] = useState(projects[0]?.slug);
  const d = projects.find((p) => p.slug === slug);
  return (
    <>
      {/* First, so it is in reach without scrolling on a small laptop. */}
      <DemoActionButton
        what="Requesting an introduction"
        simulate={d && { href: `/demo/introductions?start=${d.slug}`, label: "Try it in the simulation" }}
        className={buttonClass("primary", "lg", "mt-5 w-full")}
      >
        Request an introduction
      </DemoActionButton>
      {d ? (
        <fieldset className="mt-5">
          <legend className="font-semibold text-ink-900">{projects.length > 1 ? "Which project to ask about" : "About this project"}</legend>
          <div className="mt-2 grid gap-2">
            {projects.map((p) => {
              const on = p.slug === slug;
              return (
                <label key={p.slug} className={cx("block rounded-xl border p-3.5 transition-colors", on ? "border-teal-600 ring-1 ring-teal-600" : "cursor-pointer border-line hover:border-ink-300")}>
                  <span className="flex items-start gap-2.5">
                    <input type="radio" name="ask-about" value={p.slug} checked={on} onChange={() => setSlug(p.slug)} className={cx("mt-1 accent-[var(--color-teal-600)]", projects.length === 1 && "sr-only")} />
                    <span className="min-w-0">
                      <span className="block font-medium leading-snug text-ink-900">{p.title}</span>
                      <span className="block text-sm text-ink-600">{placeLabel(p.place)}</span>
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <dl aria-live="polite" className="mt-3 space-y-1.5 text-sm">
            {(
              [
                ["Smallest loan", compactPounds(d.minimumParticipation)],
                ["Duration", `${d.durationMonths} months`],
                ["Security offered", securityShort(d.security)],
                ["Needed in total", compactPounds(d.fundingRequired)],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-ink-600">{k}</dt>
                <dd className="num text-right font-medium text-ink-900">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 flex justify-between gap-3 text-sm text-ink-600">
            Self-reported
            <Link href={`/marketplace/developments/${d.slug}`} className="font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900">
              See the project
            </Link>
          </p>
        </fieldset>
      ) : (
        <p className="mt-4 text-ink-700">Nothing is looking for a loan right now. You can still ask to meet.</p>
      )}
    </>
  );
}
