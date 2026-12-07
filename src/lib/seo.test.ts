import { describe, expect, it } from "vitest";
import { PRODUCTS, type CatalogProduct } from "@/lib/catalog";
import { productListJsonLd } from "@/lib/seo";

const SKI_PACK: CatalogProduct = {
  code: "ski-pack-adulte",
  name: "Pack ski adulte",
  description: "",
  priceCents: 11270,
  targetAudience: "vacancier",
  category: "ski",
  active: true,
  skier: "adulte",
};

const LINGE = PRODUCTS.find((p) => p.category === "linge")!;

function offerOf(product: CatalogProduct) {
  const list = productListJsonLd([product], "/test");
  return list.itemListElement[0].item.offers as Record<string, unknown>;
}

describe("productListJsonLd", () => {
  it("déclare la politique de retour sur toutes les offres", () => {
    for (const product of [LINGE, SKI_PACK]) {
      expect(offerOf(product).hasMerchantReturnPolicy).toEqual({
        "@type": "MerchantReturnPolicy",
        applicableCountry: "FR",
        returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
      });
    }
  });

  it("indique les frais de livraison du linge", () => {
    const shipping = offerOf(LINGE).shippingDetails as {
      shippingRate: { value: number; currency: string };
      shippingDestination: { addressCountry: string };
    };
    expect(shipping.shippingRate).toMatchObject({ value: 30, currency: "EUR" });
    expect(shipping.shippingDestination.addressCountry).toBe("FR");
  });

  it("n'indique pas de livraison pour le ski (retrait en magasin)", () => {
    expect(offerOf(SKI_PACK).shippingDetails).toBeUndefined();
  });
});
