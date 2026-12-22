"use client";

import type { PastProjectPictureRow } from "@/lib/database.types";
import { BuildingPhotos } from "@/components/building-photos";
import { deletePhotoAction, finishPhotoAction, startPhotoAction } from "./actions";

export function ProjectPhotos({ projectId, pictures }: { projectId: string; pictures: Pick<PastProjectPictureRow, "id" | "caption" | "ready_at">[] }) {
  return <BuildingPhotos ownerId={projectId} pictures={pictures} actions={{ start: startPhotoAction, finish: finishPhotoAction, remove: deletePhotoAction }} />;
}
