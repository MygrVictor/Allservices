import { JsonLd } from "@/components/json-ld";
import { productsForAudience } from "@/lib/catalog";
import { pageMetadata, productListJsonLd } from "@/lib/seo";
import { loadSettings } from "@/lib/settings";

export const metadata = pageMetadata({
  title: "Location de linge Arc 1800 et 2000",
  description:
    "Louez draps, serviettes et équipement bébé pour votre séjour aux Arcs 1800 et 2000. Réservation en ligne, retrait en agence ou livraison dans le logement.",
  path: "/vacanciers",
});

export default async function VacanciersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await loadSettings();
  const offers = productsForAudience("vacancier").filter(
    (p) => p.category !== "ski" && p.category !== "livraison",
  );
  return (
    <>
      <JsonLd data={productListJsonLd(offers, "/vacanciers")} />
      {children}
    </>
  );
}
