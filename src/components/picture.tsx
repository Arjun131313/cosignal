import Image from "next/image";
import type { ShownPicture } from "@/lib/database.types";
import { pictureSrc } from "@/lib/showcase";
import { cx } from "./ui";

/** A picture from the private store. Never through the image optimiser, which would keep a copy anybody could ask for. */
export function Picture({ picture: p, className, alt = p.caption }: { picture: Pick<ShownPicture, "id" | "caption">; className?: string; alt?: string }) {
  return <Image src={pictureSrc(p.id)} alt={alt} width={960} height={640} unoptimized className={cx("bg-ink-100 object-cover", className)} />;
}

/** Photos of one listing, moved along with a finger or the arrow keys. */
export function PhotoStrip({ pictures }: { pictures: Pick<ShownPicture, "id" | "caption">[] }) {
  if (!pictures.length) return null;
  return (
    <section aria-label="Photos" className="mb-5">
      {/* tabIndex: a row that scrolls must be reachable from the keyboard. */}
      <ul tabIndex={0} aria-label="Photos from the operator" className="flex snap-x gap-3 overflow-x-auto pb-2">
        {pictures.map((p) => (
          <li key={p.id} className={cx("shrink-0 snap-start", pictures.length === 1 ? "w-full max-w-2xl" : "w-[85%] sm:w-96")}>
            <Picture picture={p} alt={`Photo: ${p.caption}`} className="aspect-[3/2] w-full rounded-[var(--radius-card)]" />
            <p className="mt-1.5 break-words text-sm text-ink-700">{p.caption}</p>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-ink-500">Added by the operator. We have not visited the property or checked what the photos show.</p>
    </section>
  );
}
