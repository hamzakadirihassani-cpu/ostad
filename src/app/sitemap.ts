import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Lu à chaque requête : suit SITE_URL (domaine) sans rebuild. */
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return ["", "/abonnements", "/connexion", "/confidentialite", "/mentions-legales", "/conditions"].map((p) => ({
    url: `${SITE_URL}${p}`, lastModified: now, changeFrequency: p === "" ? "weekly" : "monthly", priority: p === "" ? 1 : 0.6,
  }));
}
