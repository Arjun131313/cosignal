import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { PUBLIC_PAGES, siteIsPublic } from "@/lib/public-pages";

/** Fixed pages only: never a member, a real listing or a made-up one. Empty until SITE_PUBLIC=on. */
export default function sitemap(): MetadataRoute.Sitemap {
  return siteIsPublic() ? PUBLIC_PAGES.map((path) => ({ url: `${siteUrl()}${path === "/" ? "" : path}` })) : [];
}
