import type { Metadata } from "next";
import {
  SKI_DEFAULT_DAYS,
  isOrderable,
  skiPriceForDays,
  type CatalogProduct,
} from "@/lib/catalog";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.allservicesmontagne.com"
).replace(/\/$/, "");

/** Métadonnées d'une page publique : titre, description, canonique et aperçu social. */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  /** Chemin de la page, ex. "/vacanciers" (sert à l'URL canonique). */
  path: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName: "All Services Montagne",
      url: `${SITE_URL}${path}`,
      title,
      description,
    },
  };
}

export const NOINDEX: Metadata = { robots: { index: false, follow: false } };

/** Données structurées « liste de produits avec prix » construites depuis le catalogue. */
export function productListJsonLd(products: CatalogProduct[], path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products
      .filter((p) => p.active)
      .map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Product",
          name: p.name,
          description: p.description,
          ...(p.photo ? { image: `${SITE_URL}${p.photo}` } : {}),
          brand: { "@type": "Brand", name: "All Services Montagne" },
          offers: {
            "@type": "Offer",
            url: `${SITE_URL}${path}`,
            priceCurrency: "EUR",
            price: (
              (p.category === "ski"
                ? skiPriceForDays(p, SKI_DEFAULT_DAYS)
                : p.priceCents) / 100
            ).toFixed(2),
            availability: isOrderable(p)
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            seller: { "@type": "Organization", name: "All Services Montagne" },
          },
        },
      })),
  };
}
