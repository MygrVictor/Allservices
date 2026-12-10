import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Pages privées ou sans intérêt pour les moteurs de recherche.
      disallow: [
        "/admin",
        "/api/",
        "/commande",
        "/paiement",
        "/espace-pro",
        // Seulement les sous-pages (confirmation de paiement) : /reservation
        // elle-même redirige vers /vacanciers et Google doit voir la redirection.
        "/reservation/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
