/**
 * Grille tarifaire Skiset Les Arcs, hiver 2026/2027 (prix publics TTC en
 * euros, skis + chaussures + bâtons ou snowboard + bottes).
 * Sert d'aide à la saisie dans le back-office : on choisit une gamme, on
 * applique la remise, puis on peut ajuster chaque prix avant d'enregistrer.
 * Colonnes : 1 jour, 2 jours, … 15 jours.
 */
export const SKISET_GRIDS = [
  {
    id: "decouverte-adulte",
    label: "Découverte adulte",
    prices: [
      41, 82, 123, 164, 198, 205, 234, 263, 292, 321, 350, 379, 408, 437, 466,
    ],
  },
  {
    id: "teen-decouverte",
    label: "Teen Découverte (ado)",
    prices: [
      31, 62, 93, 124, 147, 152, 172, 192, 212, 232, 252, 272, 292, 312, 332,
    ],
  },
  {
    id: "minikid",
    label: "Mini Kid (skis 80 et 90 cm)",
    prices: [14, 28, 42, 56, 63, 68, 79, 90, 101, 112, 123, 134, 145, 156, 167],
  },
  {
    id: "espoir",
    label: "Espoir (skis 100 et 150 cm)",
    prices: [
      21, 42, 63, 84, 94, 99, 114, 129, 144, 159, 174, 189, 204, 219, 234,
    ],
  },
  {
    id: "rider-junior",
    label: "Rider Junior (skis 100 et 150 cm)",
    prices: [
      25, 50, 75, 100, 120, 125, 142, 159, 176, 193, 210, 227, 244, 261, 278,
    ],
  },
] as const;

/** Remise appliquée par défaut sur les prix publics Skiset. */
export const SKISET_DEFAULT_DISCOUNT = 45;
