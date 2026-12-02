import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Lu à chaque requête : suit SITE_URL (domaine) sans rebuild. */
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/famille", "/classe/", "/admin"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
