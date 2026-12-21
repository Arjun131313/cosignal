"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import type { FormState } from "@/lib/validation";
import { FormMessage, cx } from "./ui";

/**
 * A form for one server action that shows its answer. What was typed is kept
 * after an error and cleared after success. Still submits without JavaScript.
 */
export function ActionForm({
  action,
  label,
  className,
  children,
  keepValues,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  label: string;
  className?: string;
  children: ReactNode;
  keepValues?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, { ok: false } as FormState);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!state.ok) return;
    if (!keepValues) ref.current?.reset();
    router.refresh();
  }, [state, router, keepValues]);
  const firstError = state.fieldErrors && Object.values(state.fieldErrors).flat()[0];
  return (
    <form
      ref={ref}
      action={dispatch}
      aria-label={label}
      aria-busy={pending}
      className={cx("grid gap-3", className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <FormMessage ok={state.ok} message={firstError ?? state.message} />
    </form>
  );
}
