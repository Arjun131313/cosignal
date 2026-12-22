import { startTransition, type FormEvent } from "react";

/**
 * onSubmit for a form that also has action={dispatch}. React clears a form after
 * its action runs, even when the answer is an error; submitting it ourselves
 * keeps what was typed and chosen. Without JavaScript the action still runs.
 */
export function keepTyped(dispatch: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(data));
  };
}
