import { JsonLd } from "@/components/json-ld";
import { productsForAudience } from "@/lib/catalog";
import { pageMetadata, productListJsonLd } from "@/lib/seo";
import { loadSettings } from "@/lib/settings";

export const metadata = pageMetadata({
  title: "Location de linge de lit aux Arcs",
  description:
    "Réservez en ligne votre linge de lit, serviettes et équipements bébé avant d'arriver aux Arcs 1800 ou 2000. Retrait en agence ou livraison.",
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
