"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ListingFileRow } from "@/lib/database.types";
import { FILE_KINDS, fileProblem, formatSize } from "@/lib/member-introductions";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { ActionForm } from "@/components/action-form";
import { Button, FormMessage } from "@/components/ui";
import { deleteFileAction, finishUploadAction, startUploadAction } from "./file-actions";

type FileItem = Pick<ListingFileRow, "id" | "kind" | "file_name" | "size_bytes" | "ready_at" | "removed_at">;

/** Papers about the property. They can change only while the listing is being edited. */
export function ListingFiles({ listingId, files, editing }: { listingId: string; files: FileItem[]; editing: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok?: boolean; message?: string }>({ ok: false });

  async function upload(form: HTMLFormElement) {
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File) || !file.name) return setResult({ ok: false, message: "Choose a PDF first." });
    const problem = fileProblem(file);
    if (problem) return setResult({ ok: false, message: problem });
    setBusy(true);
    setResult({ ok: false });
    try {
      const start = await startUploadAction(listingId, String(data.get("kind")), file.name, file.size);
      if (!start.ok) return setResult(start);
      const sent = await createBrowserSupabase()?.storage.from("listing-files").uploadToSignedUrl(start.path, start.token, file, { contentType: "application/pdf" });
      // Also when sending failed: the second step then clears up after it.
      const end = await finishUploadAction(start.fileId);
      setResult(sent?.error && end.ok ? { ok: false, message: "The upload did not finish. Please try again." } : { ok: end.ok, message: end.message });
      if (end.ok) form.reset();
    } catch {
      setResult({ ok: false, message: "The upload did not finish. Check your connection and try again." });
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <div className="grid gap-4">
      {files.length ? (
        <ul className="divide-y divide-line" aria-label="Files">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span className="min-w-0 break-words">
                {f.ready_at && !f.removed_at ? (
                  <a href={`/app/files/${f.id}`} className="font-semibold underline underline-offset-4">
                    {f.file_name}
                  </a>
                ) : (
                  <span className="font-semibold">{f.file_name}</span>
                )}{" "}
                <span className="text-ink-500">
                  {f.kind}, {formatSize(f.size_bytes)}
                  {f.removed_at ? ". Hidden; the stored copy still has to be deleted" : f.ready_at ? "" : ". The upload did not finish"}
                </span>
              </span>
              {editing && (
                <ActionForm action={deleteFileAction} label={`Delete ${f.file_name}`}>
                  <input type="hidden" name="fileId" value={f.id} />
                  <input type="hidden" name="listingId" value={listingId} />
                  <Button type="submit" variant="danger" size="sm" aria-label={`Delete ${f.file_name}`}>
                    Delete
                  </Button>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-500">No files yet.</p>
      )}
      {editing && (
        <form
          aria-label="Add a file"
          className="grid gap-3 border-t border-line pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void upload(e.currentTarget);
          }}
        >
          <label className="grid max-w-xs gap-1.5 text-sm font-semibold">
            Kind of file
            <select name="kind" className="rounded-md border border-ink-200 bg-white px-3 py-2 font-normal">
              {FILE_KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            PDF, up to 10 MB
            <input type="file" name="file" accept="application/pdf,.pdf" className="font-normal" />
          </label>
          <p className="text-sm text-ink-500">Papers about the property only. Never add passports, driving licences, bank statements or anyone else&apos;s personal details.</p>
          <FormMessage ok={result.ok} message={result.message} />
          <div>
            <Button type="submit" variant="secondary" disabled={busy}>
              {busy ? "Adding…" : "Add file"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
