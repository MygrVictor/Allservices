import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // Les photos des produits sont servies par /api/images/ et utilisées
      // dans les données structurées : Google doit pouvoir les lire.
      allow: ["/", "/api/images/"],
      // /admin, /commande, /paiement et /espace-pro ne sont pas bloqués ici :
      // ils portent un « noindex », que Google ne peut lire que s'il a le
      // droit d'explorer la page. Bloqués, ils finissaient en « Indexée malgré
      // le blocage par le fichier robots.txt ».
      disallow: [
        "/api/",
        // Seulement les sous-pages (confirmation de paiement) : /reservation
        // elle-même redirige vers /vacanciers et Google doit voir la redirection.
        "/reservation/",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
