/** @type {import('next').NextConfig} */
const nextConfig = {
  // Image Docker (serveur Hetzner) : sortie autonome. Inactif sur Vercel.
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  reactStrictMode: true,
  images: {
    // Photos placeholder libres de droits (à remplacer par les photos fournies)
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  experimental: {
    // pdf-lib est utilisé côté serveur (bons de commande)
    serverComponentsExternalPackages: ["pdf-lib", "sharp"],
    // Envoi de photos depuis le back-office
    serverActions: { bodySizeLimit: "6mb" },
  },
  async redirects() {
    return [
      // Page « Bons plans » supprimée : contenu intégré en bandeau sur l'accueil
      { source: "/bons-plans", destination: "/", statusCode: 301 },
      // Anciennes adresses de la boutique WooCommerce (encore connues de Google)
      {
        source: "/produit/avec-etat-des-lieux-de-sortie",
        destination: "/proprietaires",
        statusCode: 301,
      },
      { source: "/produit/:slug*", destination: "/vacanciers", statusCode: 301 },
      {
        source: "/categorie-produit/:slug*",
        destination: "/vacanciers",
        statusCode: 301,
      },
      { source: "/boutique", destination: "/vacanciers", statusCode: 301 },
      { source: "/panier", destination: "/vacanciers", statusCode: 301 },
      {
        source: "/laverie",
        destination: "/laverie-conciergerie",
        statusCode: 301,
      },
      // Formulaire de réservation fusionné dans la page Vacanciers
      {
        source: "/reservation",
        destination: "/vacanciers#reserver",
        statusCode: 301,
      },
    ];
  },
};

export default nextConfig;
