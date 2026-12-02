import { SITE_URL } from "@/lib/seo";
import { SITE, STATIONS } from "@/lib/site-config";

export const dynamic = "force-static";

/** Résumé factuel du site pour les moteurs de réponse IA (convention llms.txt). */
export function GET() {
  const body = `# All Services Montagne

> Conciergerie, laverie et location de linge et de ski aux Arcs 1800 et 2000 (Bourg-Saint-Maurice, Savoie, France). Deux agences, équipe locale.

## Agences
${STATIONS.map((s) => `- ${s.name} : ${s.address}. ${s.directions}`).join("\n")}
- Téléphone : ${SITE.phone} · Email : ${SITE.email}
- Horaires : ${SITE.openingHours}

## Pages utiles
- [Location de linge de lit (vacanciers)](${SITE_URL}/vacanciers) : réservation en ligne, retrait en agence ou livraison.
- [Location de ski avec Skiset](${SITE_URL}/packs-ski) : packs adulte et enfant, de 1 à 15 jours, retrait la veille de l'arrivée à partir de ${SITE.skiPickupTime}.
- [Services pour propriétaires](${SITE_URL}/proprietaires) : remise de clefs, états des lieux, ménage, blanchisserie.
- [Laverie et conciergerie](${SITE_URL}/laverie-conciergerie) : agences, laverie automatique 7j/7 24h/24 à Arc 2000.
- [Questions fréquentes](${SITE_URL}/faq)
- [Contact](${SITE_URL}/contact)
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
