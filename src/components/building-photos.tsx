"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormState } from "@/lib/validation";
import { MAX_PHOTOS, cleanJpeg } from "@/lib/past-projects";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { ActionForm } from "@/components/action-form";
import { Button, FormMessage } from "@/components/ui";

/**
 * Redraws the photo in the browser, no longer than 1,800 pixels on a side, and
 * saves it as a JPEG with nothing hidden inside. So the place and time a phone
 * writes into a photo never leave the operator's device.
 */
async function redraw(file: File): Promise<Blob | null> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1800 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  pen.fillStyle = "#ffffff"; // behind a see-through PNG
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const drawn = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));
  const clean = drawn && cleanJpeg(new Uint8Array(await drawn.arrayBuffer()));
  return clean ? new Blob([clean], { type: "image/jpeg" }) : null;
}

export type PhotoStart = { ok: true; pictureId: string; path: string; token: string } | { ok: false; message: string };
export type PhotoActions = {
  start: (ownerId: string, caption: string, size: number) => Promise<PhotoStart>;
  finish: (pictureId: string) => Promise<FormState>;
  remove: (prev: FormState, formData: FormData) => Promise<FormState>;
};

/** Photos of a building, for anything that keeps them in the private "project-photos" store. `actions` says whose they are and checks it. */
export function BuildingPhotos({ ownerId, pictures, actions, closed, photoPath = "/app/photos", max = MAX_PHOTOS, name = "photo", example = "For example: kitchen before the works", hint = "The building only. No people, number plates, house numbers or paperwork." }: { ownerId: string; pictures: { id: string; caption: string; ready_at: string | null }[]; actions: PhotoActions; closed?: boolean; photoPath?: string; max?: number; /** What one is called, where a page has several of these. */ name?: string; example?: string; hint?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok?: boolean; message?: string }>({});

  async function upload(form: HTMLFormElement) {
    const data = new FormData(form);
    const file = data.get("photo");
    const caption = String(data.get("caption") ?? "").trim();
    if (!(file instanceof File) || !file.name) return setResult({ ok: false, message: "Choose a photo first." });
    if (caption.length < 3) return setResult({ ok: false, message: "Say what the photo shows." });
    setBusy(true);
    setResult({});
    try {
      const photo = await redraw(file).catch(() => null);
      if (!photo) return setResult({ ok: false, message: "We could not read that photo. Use a JPEG, PNG or WebP." });
      const start = await actions.start(ownerId, caption, photo.size);
      if (!start.ok) return setResult(start);
      await createBrowserSupabase()?.storage.from("project-photos").uploadToSignedUrl(start.path, start.token, photo, { contentType: "image/jpeg" });
      // Also when sending failed: the second step then clears up after it.
      const end = await actions.finish(start.pictureId);
      setResult({ ok: end.ok, message: end.message });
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
      {pictures.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label={name === "photo" ? "Photos" : `Your ${name}`}>
          {pictures.map((x) => (
            <li key={x.id} className="grid content-start gap-1.5 text-sm">
              {x.ready_at ? (
                <Image src={`${photoPath}/${x.id}`} alt={`Photo: ${x.caption}`} width={480} height={360} unoptimized className="aspect-[4/3] w-full rounded-lg bg-ink-100 object-cover" />
              ) : (
                <p className="grid aspect-[4/3] place-items-center rounded-lg bg-ink-100 p-3 text-center text-ink-600">The upload did not finish</p>
              )}
              <span className="break-words text-ink-700">{x.caption}</span>
              <ActionForm action={actions.remove} label={`Delete photo: ${x.caption}`}>
                <input type="hidden" name="pictureId" value={x.id} />
                <div>
                  <Button type="submit" variant="danger" size="sm" aria-label={`Delete photo: ${x.caption}`}>
                    Delete
                  </Button>
                </div>
              </ActionForm>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-600">{name === "photo" ? "No photos yet." : `No ${name} yet.`}</p>
      )}
      {!closed && pictures.length < max && (
        <form
          aria-label={`Add a ${name}`}
          className="grid gap-3 border-t border-line pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void upload(e.currentTarget);
          }}
        >
          <label className="grid gap-1.5 text-sm font-semibold">
            Photo
            <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="min-w-0 font-normal" />
          </label>
          <label className="grid max-w-md gap-1.5 text-sm font-semibold">
            What it shows
            <input name="caption" maxLength={120} placeholder={example} className="control" />
          </label>
          <p className="text-sm text-ink-600">{hint} We remove the location your phone hides in a photo before it is sent.</p>
          <FormMessage ok={result.ok} message={result.message} />
          <div>
            <Button type="submit" variant="secondary" disabled={busy}>
              {busy ? "Adding…" : `Add ${name}`}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
