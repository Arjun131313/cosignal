import Link from "next/link";
import { developmentBySlug } from "@/lib/marketplace";

/** Which project a message or enquiry is about. Every one names its own, so two conversations with one person never blur. */
export function AboutProject({ slug }: { slug: string }) {
  const d = developmentBySlug(slug);
  if (!d) return null;
  return (
    <span className="block text-xs text-ink-600">
      About{" "}
      <Link href={`/marketplace/developments/${d.slug}`} className="font-medium text-ink-900 underline underline-offset-2">
        {d.title}, {d.place.town}
      </Link>
    </span>
  );
}
