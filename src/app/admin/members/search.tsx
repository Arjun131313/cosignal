"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ROLE_LABELS } from "@/lib/roles";
import { Button, Card, Field, FormMessage } from "@/components/ui";
import { findMembersAction, type SearchState } from "./actions";

const initial: SearchState = {};

export function MemberSearch() {
  const [state, action, pending] = useActionState(findMembersAction, initial);
  return (
    <div className="grid gap-5">
      <Card>
        <form action={action} noValidate className="grid max-w-xl gap-3" aria-label="Find a member">
          <Field label="Name or email address" name="q" autoComplete="off" hint="At least 3 letters. Searches are logged, without what you typed." />
          <FormMessage message={state.message} />
          <div>
            <Button type="submit" disabled={pending}>
              {pending ? "Looking…" : "Find"}
            </Button>
          </div>
        </form>
      </Card>
      {state.found && (
        <Card>
          <p role="status" className="mb-2 text-sm text-ink-500">
            {state.found.length === 0 ? "Nobody found." : state.found.length === 20 ? "First 20 found. Type more to narrow it down." : `${state.found.length} found.`}
          </p>
          <ul className="divide-y divide-line text-sm">
            {state.found.map((m) => (
              <li key={m.id} className="py-3">
                <Link href={`/admin/members/${m.id}`} prefetch={false} className="font-semibold underline underline-offset-4">
                  {m.full_name || "No name"}
                </Link>
                <p className="break-words text-ink-700">
                  {m.email}, {m.roles.map((r) => ROLE_LABELS[r].label.toLowerCase()).join(" and ") || "no role yet"}
                  {m.closed ? ", closed" : m.suspended ? ", suspended" : ""}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
