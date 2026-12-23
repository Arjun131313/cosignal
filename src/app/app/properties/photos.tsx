"use client";

import { BuildingPhotos } from "@/components/building-photos";
import { deleteUpdatePhotoAction, finishUpdatePhotoAction, startUpdatePhotoAction } from "./actions";

export function UpdatePhotos({ updateId, pictures, closed }: { updateId: string; pictures: { id: string; caption: string; ready_at: string | null }[]; closed: boolean }) {
  return <BuildingPhotos ownerId={updateId} pictures={pictures} closed={closed} photoPath="/app/photos/updates" actions={{ start: startUpdatePhotoAction, finish: finishUpdatePhotoAction, remove: deleteUpdatePhotoAction }} />;
}
