import { Button, Notice } from "./ui";

/** "Report this": folded away, works without JavaScript. The other person is never told who reported. */
export function ReportForm({
  action,
  hidden,
  what,
  done,
  failed,
  compact,
}: {
  action: (formData: FormData) => Promise<void>;
  hidden: Record<string, string>;
  what: string;
  done?: boolean;
  failed?: boolean;
  compact?: boolean;
}) {
  const id = `report-${Object.values(hidden).join("-")}`;
  if (done) return <Notice title="Reported">Our staff will look at it. We will tell you in your notifications when they have.</Notice>;
  return (
    <details className={compact ? "mt-1 text-xs" : "mt-5 text-sm"} open={failed}>
      <summary className="cursor-pointer text-ink-700 underline">Report {what}</summary>
      <form action={action} className="mt-3 grid max-w-xl gap-2">
        {Object.entries(hidden).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {failed && <Notice kind="warn">Your report was not sent. Say what is wrong in 5 to 1,000 characters.</Notice>}
        <label htmlFor={id} className="font-semibold">
          What is wrong?
        </label>
        <textarea id={id} name="reason" required minLength={5} maxLength={1000} rows={3} className="rounded-md border border-ink-200 bg-white px-3 py-2" />
        <p className="text-ink-500">Only our staff see this. We do not tell the other person who reported it.</p>
        <div>
          <Button type="submit" variant="secondary" size="sm">
            Send report
          </Button>
        </div>
      </form>
    </details>
  );
}
