import { JsonLd } from "@/components/json-ld";
import { PageContainer } from "@/components/page-container";
import {
  DELIVERY_PRODUCT_CODE,
  PRODUCTS,
  formatEuros,
  isOrderable,
  skiPacks,
  skiPriceForDays,
} from "@/lib/catalog";
import { getLocale } from "@/lib/i18n-server";
import { makeT } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { loadSettings } from "@/lib/settings";
import { SITE, siteText } from "@/lib/site-config";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  const t = makeT(getLocale());
  return pageMetadata({
    title: t(
      "FAQ : linge, ski, livraison, agences",
      "FAQ: linen, ski rental, delivery, offices",
    ),
    description: t(
      "Retrait du matériel de ski, location de linge de lit, livraison, horaires et agences aux Arcs 1800 et 2000 : les réponses à vos questions.",
      "Ski equipment pick-up, bed linen rental, delivery, opening hours and offices in Les Arcs 1800 and 2000: all the answers.",
    ),
    path: "/faq",
  });
}

export default async function FaqPage() {
  await loadSettings();
  const locale = getLocale();
  const t = makeT(locale);
  const hours = siteText(locale);

  const delivery = PRODUCTS.find((p) => p.code === DELIVERY_PRODUCT_CODE);
  const deliveryPrice = delivery
    ? formatEuros(delivery.priceCents, locale)
    : "";
  const cheapestSkiDay = skiPacks()
    .filter(isOrderable)
    .map((p) => skiPriceForDays(p, 1))
    .sort((a, b) => a - b)[0];

  const faqs: { q: string; a: string }[] = [
    {
      q: t(
        "Où sont les agences All Services Montagne aux Arcs ?",
        "Where are the All Services Montagne offices in Les Arcs?",
      ),
      a: t(
        "Il y a deux agences. Arc 1800 : galerie commerçante du Charvet, en bas de la Poste (accès piéton depuis la gare routière du Charvet). Arc 2000 : place haute, en face du magasin Skiset Aiguille Rouge.",
        "There are two offices. Arc 1800: Charvet shopping arcade, below the Post Office (pedestrian access from the Charvet bus station). Arc 2000: upper square, opposite the Skiset Aiguille Rouge shop.",
      ),
    },
    {
      q: t(
        "Quels sont vos horaires d'ouverture ?",
        "What are your opening hours?",
      ),
      a: `${hours.openingHours}.`,
    },
    {
      q: t(
        "Comment louer du linge de lit avant mon arrivée aux Arcs ?",
        "How can I rent bed linen before arriving in Les Arcs?",
      ),
      a: t(
        `Réservez en ligne sur la page Vacanciers : choisissez votre station (Arc 1800 ou Arc 2000), vos dates et vos kits de linge, puis payez en ligne. Le retrait en agence est gratuit${deliveryPrice ? `, et la livraison à votre hébergement le jour d'arrivée (${hours.deliveryWindow}) coûte ${deliveryPrice}` : ""}.`,
        `Book online on the Holidaymakers page: choose your resort (Arc 1800 or Arc 2000), your dates and your linen kits, then pay online. In-store collection is free${deliveryPrice ? `, and delivery to your accommodation on arrival day (${hours.deliveryWindow}) costs ${deliveryPrice}` : ""}.`,
      ),
    },
    {
      q: t(
        "Combien de jours couvre le tarif de location du linge ?",
        "How many days does the linen rental price cover?",
      ),
      a: t(
        "Le tarif de base couvre 7 jours, même pour un séjour plus court. Au-delà, un supplément par jour s'applique dès le 8e jour sur certains articles ; il est calculé automatiquement selon vos dates.",
        "The base price covers 7 days, even for a shorter stay. Beyond that, some items have a per-day supplement from day 8, calculated automatically from your dates.",
      ),
    },
    {
      q: t(
        "Comment fonctionne la location de ski avec Skiset ?",
        "How does ski rental with Skiset work?",
      ),
      a: t(
        `Choisissez vos packs adulte ou enfant sur la page Packs ski, puis le nombre de jours (de 1 à 15). Le prix dépend du pack et de la durée (dégressif : plus vous louez longtemps, moins le jour coûte)${cheapestSkiDay ? `, à partir de ${formatEuros(cheapestSkiDay, locale)} la journée` : ""}. Après paiement, vous recevez un bon par email et vous retirez le matériel chez notre partenaire Skiset, dans la station choisie au moment du paiement.`,
        `Choose your adult or child packs on the Ski packs page, then the number of days (1 to 15). The price depends on the pack and the duration (the longer you rent, the cheaper each day)${cheapestSkiDay ? `, from ${formatEuros(cheapestSkiDay, locale)} for one day` : ""}. After payment you receive a voucher by email and collect the equipment from our partner Skiset, in the resort you chose at checkout.`,
      ),
    },
    {
      q: t(
        "Quand peut-on récupérer le matériel de ski ?",
        "When can I collect the ski equipment?",
      ),
      a: t(
        `Le matériel est récupérable la veille de votre arrivée, à partir de ${SITE.skiPickupTime}. Il est à rendre au plus tard le jour de votre départ.`,
        `The equipment can be collected the day before your arrival, from ${SITE.skiPickupTime.replace("h", ":")}. It must be returned by your departure day at the latest.`,
      ),
    },
    {
      q: t(
        "Peut-on louer le ski moins longtemps que le linge ?",
        "Can I rent skis for fewer days than the linen?",
      ),
      a: t(
        "Oui. La durée de location du ski est indépendante de celle du linge : vous pouvez par exemple louer le linge une semaine et ne skier que 3 jours.",
        "Yes. The ski rental duration is independent of the linen rental: for example you can rent linen for a week and ski for only 3 days.",
      ),
    },
    {
      q: t(
        "Que faut-il présenter pour retirer son matériel de ski ?",
        "What do I need to collect my ski equipment?",
      ),
      a: t(
        "Votre bon (imprimé ou sur téléphone) et une pièce d'identité. Prévoyez la pointure, la taille et le poids de chaque skieur pour le réglage des fixations.",
        "Your voucher (printed or on your phone) and an ID. Have each skier's shoe size, height and weight ready for the binding adjustment.",
      ),
    },
    {
      q: t(
        "Y a-t-il une laverie automatique aux Arcs ?",
        "Is there a self-service launderette in Les Arcs?",
      ),
      a: t(
        "Oui, à Arc 2000 : une laverie automatique en libre-service, ouverte à l'année, 7j/7 et 24h/24. À Arc 1800, vous pouvez déposer votre linge à l'agence pour une blanchisserie.",
        "Yes, in Arc 2000: a self-service launderette open all year round, 7 days a week, 24/7. In Arc 1800 you can drop your laundry at the office for a laundry service.",
      ),
    },
    {
      q: t(
        "Proposez-vous des services pour les propriétaires et les loueurs ?",
        "Do you offer services for owners and rental managers?",
      ),
      a: t(
        "Oui : accueil des clients et remise de clefs, états des lieux, ménage de fin de séjour, blanchisserie et location de linge, sur les Arcs 1800 et 2000. Contactez-nous depuis la page Propriétaires.",
        "Yes: guest welcome and key handover, check-in/check-out inspections, end-of-stay cleaning, laundry and linen rental, in Les Arcs 1800 and 2000. Contact us from the Owners page.",
      ),
    },
    {
      q: t(
        "Comment se passe le paiement et que reçois-je après ma commande ?",
        "How does payment work and what do I receive after ordering?",
      ),
      a: t(
        "Le paiement se fait en ligne, de façon sécurisée, sans créer de compte. Après paiement, votre bon de commande PDF est téléchargeable et envoyé par email : un bon pour le linge et un bon séparé pour le ski.",
        "Payment is made online, securely, without creating an account. After payment, your PDF order form can be downloaded and is emailed to you: one form for linen and a separate one for skiing.",
      ),
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <PageContainer>
      <JsonLd data={jsonLd} />
      <section className="mx-auto max-w-3xl py-12">
        <h1 className="text-4xl text-ardoise">
          {t("Questions fréquentes", "Frequently asked questions")}
        </h1>
        <p className="mt-3 text-slate-700">
          {t(
            "Linge, location de ski, livraison, horaires et agences aux Arcs 1800 et 2000.",
            "Linen, ski rental, delivery, opening hours and offices in Les Arcs 1800 and 2000.",
          )}
        </p>
        <div className="mt-8 space-y-6">
          {faqs.map((f) => (
            <article key={f.q}>
              <h2 className="text-xl font-semibold text-ardoise">{f.q}</h2>
              <p className="mt-2 leading-7 text-slate-700">{f.a}</p>
            </article>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
