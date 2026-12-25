"use client";

import type { OperatorPictureRow } from "@/lib/database.types";
import { PROFILE_PICTURES } from "@/lib/showcase";
import { ActionForm } from "@/components/action-form";
import { BuildingPhotos } from "@/components/building-photos";
import { Button, Field } from "@/components/ui";
import { chooseAddressAction, deletePictureAction, finishPictureAction, startPictureAction } from "./actions";

type Shown = Pick<OperatorPictureRow, "id" | "kind" | "caption" | "ready_at">;
const actions = { start: startPictureAction, finish: finishPictureAction, remove: deletePictureAction };

export function ListingPhotos({ listingId, pictures, closed }: { listingId: string; pictures: Shown[]; closed: boolean }) {
  return <BuildingPhotos ownerId={listingId} pictures={pictures} actions={actions} closed={closed} photoPath="/app/photos/showcase" example="For example: the front, before the works" />;
}

export function ProfilePictures({ pictures }: { pictures: Shown[] }) {
  return (
    <div className="grid gap-8 lg:grid-cols-3">
      {PROFILE_PICTURES.map(({ kind, name, example, hint }) => (
        <section key={kind} aria-label={`Your ${name}`}>
          <h3 className="mb-3 font-semibold first-letter:uppercase">{name}</h3>
          <BuildingPhotos ownerId={kind} pictures={pictures.filter((p) => p.kind === kind)} actions={actions} photoPath="/app/photos/showcase" max={1} name={name} example={example} hint={hint} />
        </section>
      ))}
    </div>
  );
}

export function AddressForm({ current }: { current: string | null }) {
  return (
    <ActionForm action={chooseAddressAction} label="Your profile address" keepValues className="max-w-md">
      <Field label="Address" name="address" defaultValue={current ?? ""} hint="Small letters, numbers and dashes. For example: example-homes" />
      <div>
        <Button type="submit" variant="secondary">
          Save address
        </Button>
      </div>
    </ActionForm>
  );
}
