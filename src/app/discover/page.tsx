import { permanentRedirect } from "next/navigation";

/** The old discovery preview is now the marketplace demonstration. */
export default function DiscoverPage() {
  permanentRedirect("/marketplace");
}
