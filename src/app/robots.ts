import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { siteIsPublic } from "@/lib/public-pages";

/** Nothing is indexed until SITE_PUBLIC=on. Even then, never an account, a shared record or a private link. */
export default function robots(): MetadataRoute.Robots {
  if (!siteIsPublic()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app/", "/admin/", "/auth/", "/shared/", "/join", "/invitation", "/early-access/application", "/early-access/confirm", "/demo/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
