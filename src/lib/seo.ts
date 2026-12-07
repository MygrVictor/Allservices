import type { Metadata } from "next";
import {
  DELIVERY_PRODUCT_CODE,
  PRODUCTS,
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

/**
 * Politique de retour : locations à date fixe (linge, ski), sans droit de
 * rétractation (CGV, art. 6 — article L221-28 12° du Code de la consommation).
 */
const RETURN_POLICY = {
  "@type": "MerchantReturnPolicy",
  applicableCountry: "FR",
  returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
};

/**
 * Livraison du linge dans le logement le jour d'arrivée, au tarif du produit
 * « livraison » (réglable dans le back-office). Le ski se retire en magasin
 * Skiset : pas de livraison, donc pas de shippingDetails.
 */
function lingeShippingDetails() {
  const delivery = PRODUCTS.find((p) => p.code === DELIVERY_PRODUCT_CODE);
  if (!delivery || !isOrderable(delivery)) return undefined;
  return {
    "@type": "OfferShippingDetails",
    shippingRate: {
      "@type": "MonetaryAmount",
      value: delivery.priceCents / 100,
      currency: "EUR",
    },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "FR" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: {
        "@type": "QuantitativeValue",
        minValue: 0,
        maxValue: 1,
        unitCode: "DAY",
      },
      transitTime: {
        "@type": "QuantitativeValue",
        minValue: 0,
        maxValue: 1,
        unitCode: "DAY",
      },
    },
  };
}

/** Données structurées « liste de produits avec prix » construites depuis le catalogue. */
export function productListJsonLd(products: CatalogProduct[], path: string) {
  const shippingDetails = lingeShippingDetails();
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
            ...(p.category !== "ski" && shippingDetails
              ? { shippingDetails }
              : {}),
            hasMerchantReturnPolicy: RETURN_POLICY,
          },
        },
      })),
  };
}
