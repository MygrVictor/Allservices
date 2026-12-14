import {
  BookingStatus,
  Prisma,
  Residence,
  TargetAudience,
} from "@prisma/client";
import {
  addDays,
  addWeeks,
  endOfDay,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subMonths,
  subWeeks,
  subYears,
} from "date-fns";
import { fr } from "date-fns/locale";

export type OrderFilterParams = {
  q?: string;
  date?: string;
  residence?: string;
  type?: string;
  audience?: string;
  page?: string;
  periode?: string;
  du?: string;
  au?: string;
  sur?: string;
  /** « afaire » ou « fait » : état de préparation. */
  etat?: string;
  /** Une seule commande (impression de sa fiche). */
  id?: string;
};

/** Sur quelle date porte la période : commande, arrivée, départ, séjour en cours. */
export const MODES = [
  { key: "arrivee", label: "Arrivées", hint: "Date d'arrivée sur place" },
  { key: "depart", label: "Départs", hint: "Date de départ" },
  { key: "sejour", label: "Séjours en cours", hint: "Sur place pendant la période" },
  { key: "commande", label: "Date de commande", hint: "Date de la commande / CA" },
] as const;
export type Mode = (typeof MODES)[number]["key"];

export const PERIODES = [
  { key: "aujourdhui", label: "Aujourd'hui" },
  { key: "demain", label: "Demain" },
  { key: "hier", label: "Hier" },
  { key: "semaine", label: "Cette semaine" },
  { key: "semaine-prochaine", label: "Semaine prochaine" },
  { key: "weekend", label: "Ce week-end" },
  { key: "weekend-prochain", label: "Week-end prochain" },
  { key: "semaine-derniere", label: "Semaine dernière" },
  { key: "mois", label: "Ce mois-ci" },
  { key: "mois-dernier", label: "Mois dernier" },
  { key: "annee", label: "Cette année" },
  { key: "annee-derniere", label: "Année dernière" },
  { key: "tout", label: "Tout" },
] as const;

export function parseMode(v?: string): Mode {
  return MODES.some((m) => m.key === v) ? (v as Mode) : "commande";
}

function parseDay(v?: string) {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function periodRange(
  periode: string | undefined,
  du?: string,
  au?: string,
  defaultKey = "mois",
): { from?: Date; to?: Date; label: string } {
  const now = new Date();
  const wk = { weekStartsOn: 1 as const };
  const fromCustom = parseDay(du);
  const toCustom = parseDay(au);
  if (fromCustom || toCustom) {
    return {
      from: fromCustom ? startOfDay(fromCustom) : undefined,
      to: toCustom ? endOfDay(toCustom) : undefined,
      label: `${fromCustom ? format(fromCustom, "dd/MM/yyyy") : "…"} → ${
        toCustom ? format(toCustom, "dd/MM/yyyy") : "…"
      }`,
    };
  }
  const weekend = (base: Date, label: string) => {
    const monday = startOfWeek(base, wk);
    return {
      from: startOfDay(addDays(monday, 4)), // vendredi
      to: endOfWeek(base, wk), // dimanche
      label: `${label} (ven → dim)`,
    };
  };
  switch (periode ?? defaultKey) {
    case "aujourdhui":
      return { from: startOfDay(now), to: endOfDay(now), label: "Aujourd'hui" };
    case "demain": {
      const d = addDays(now, 1);
      return { from: startOfDay(d), to: endOfDay(d), label: "Demain" };
    }
    case "hier": {
      const d = subDays(now, 1);
      return { from: startOfDay(d), to: endOfDay(d), label: "Hier" };
    }
    case "semaine":
      return {
        from: startOfWeek(now, wk),
        to: endOfWeek(now, wk),
        label: "Cette semaine",
      };
    case "semaine-prochaine": {
      const d = addWeeks(now, 1);
      return {
        from: startOfWeek(d, wk),
        to: endOfWeek(d, wk),
        label: "Semaine prochaine",
      };
    }
    case "weekend":
      return weekend(now, "Ce week-end");
    case "weekend-prochain":
      return weekend(addWeeks(now, 1), "Week-end prochain");
    case "semaine-derniere": {
      const d = subWeeks(now, 1);
      return {
        from: startOfWeek(d, wk),
        to: endOfWeek(d, wk),
        label: "Semaine dernière",
      };
    }
    case "mois-dernier": {
      const d = subMonths(now, 1);
      return {
        from: startOfMonth(d),
        to: endOfMonth(d),
        label: format(d, "MMMM yyyy", { locale: fr }),
      };
    }
    case "annee":
      return {
        from: startOfYear(now),
        to: endOfYear(now),
        label: `Année ${format(now, "yyyy")}`,
      };
    case "annee-derniere": {
      const d = subYears(now, 1);
      return {
        from: startOfYear(d),
        to: endOfYear(d),
        label: `Année ${format(d, "yyyy")}`,
      };
    }
    case "tout":
      return { label: "Depuis le début" };
    case "mois":
    default:
      return {
        from: startOfMonth(now),
        to: endOfMonth(now),
        label: format(now, "MMMM yyyy", { locale: fr }),
      };
  }
}

function pick<T extends string>(values: Record<string, T>, v?: string) {
  return v && (Object.values(values) as string[]).includes(v)
    ? (v as T)
    : undefined;
}

/** Interprète les paramètres d'URL → filtre Prisma + tri (partagé page / export). */
export function buildOrderQuery(sp: OrderFilterParams) {
  const q = sp.q?.trim();
  const residence = pick(Residence, sp.residence);
  const audience = pick(TargetAudience, sp.audience);
  // Type de commande : ski (location Skiset) ou linge (linge, services, livraison).
  const type =
    sp.type === "ski" || sp.type === "linge" ? sp.type : undefined;
  const date = sp.date;
  const mode = parseMode(sp.sur);
  const defaultKey = mode === "commande" ? "mois" : "semaine";
  const hasCustom = Boolean(sp.du || sp.au);
  const periode = hasCustom ? "perso" : (sp.periode ?? defaultKey);
  const range = periodRange(sp.periode, sp.du, sp.au, defaultKey);
  const { from, to } = range;

  let dateFilter: Prisma.BookingWhereInput = {};
  if (from || to) {
    switch (mode) {
      case "arrivee":
        dateFilter = {
          dateArrivee: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        };
        break;
      case "depart":
        dateFilter = {
          dateDepart: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        };
        break;
      case "sejour":
        dateFilter = {
          ...(to ? { dateArrivee: { lte: to } } : {}),
          ...(from ? { dateDepart: { gte: from } } : {}),
        };
        break;
      default:
        dateFilter = {
          createdAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        };
    }
  }

  const where: Prisma.BookingWhereInput = {
    // Seules les commandes payées (les paniers abandonnés restent cachés).
    status: BookingStatus.paid,
    ...dateFilter,
    ...(residence ? { residence } : {}),
    ...(audience ? { targetAudience: audience } : {}),
    ...(type
      ? {
          items: {
            some: {
              product: {
                category: type === "ski" ? "ski" : { not: "ski" },
              },
            },
          },
        }
      : {}),
    ...(date
      ? {
          dateArrivee: { lte: new Date(`${date}T23:59:59`) },
          dateDepart: { gte: new Date(`${date}T00:00:00`) },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { clientNom: { contains: q, mode: "insensitive" } },
            { clientEmail: { contains: q, mode: "insensitive" } },
            { clientTelephone: { contains: q } },
            { propertyReference: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  // Pour le terrain on trie chronologiquement ; pour le CA, du plus récent.
  const orderBy: Prisma.BookingOrderByWithRelationInput[] =
    mode === "arrivee" || mode === "sejour"
      ? [{ dateArrivee: "asc" }, { clientNom: "asc" }]
      : mode === "depart"
        ? [{ dateDepart: "asc" }, { clientNom: "asc" }]
        : [{ createdAt: "desc" }];

  return { q, residence, audience, type, date, mode, periode, range, where, orderBy };
}

/** Paramètres d'URL à conserver (sans la pagination) pour les liens d'export / impression. */
export function filterQueryString(sp: OrderFilterParams, extra?: Record<string, string>) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (v && k !== "page") params.set(k, v);
  }
  for (const [k, v] of Object.entries(extra ?? {})) params.set(k, v);
  return params.toString();
}

type Dated = { createdAt: Date; dateArrivee: Date; dateDepart: Date };

/** Regroupe par jour (arrivée, départ ou commande selon le mode) pour les listes terrain. */
export function groupByDay<T extends Dated>(bookings: T[], mode: Mode) {
  const pick = (b: T) =>
    mode === "depart"
      ? b.dateDepart
      : mode === "commande"
        ? b.createdAt
        : b.dateArrivee;
  const groups: { key: string; label: string; items: T[] }[] = [];
  for (const b of bookings) {
    const d = pick(b);
    const key = format(d, "yyyy-MM-dd");
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      const raw = format(d, "EEEE d MMMM yyyy", { locale: fr });
      g = { key, label: raw.charAt(0).toUpperCase() + raw.slice(1), items: [] };
      groups.push(g);
    }
    g.items.push(b);
  }
  return groups;
}
