import type { ShownPicture } from "@/lib/database.types";

/** Links, not pictures, so staff open only what they need and each opening is logged. */
export function StaffPictures({ pictures }: { pictures: ShownPicture[] }) {
  if (!pictures.length) return null;
  return (
    <div className="mt-3 text-sm">
      <p className="font-semibold">Photos (each opening is logged)</p>
      <ul className="list-disc pl-5">
        {pictures.map((x) => (
          <li key={x.id} className="break-words">
            <a href={`/admin/photos/showcase/${x.id}`} target="_blank" rel="noreferrer" className="underline">
              {x.kind === "listing" ? x.caption : `${x.kind}: ${x.caption}`}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
