import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { formatEuros, withRentalDays } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { residenceLabel } from "@/lib/admin";
import { preparedIds, withEtat } from "@/lib/prepared";
import { PreparedToggle } from "@/components/prepared-toggle";
import {
  MODES,
  PERIODES,
  buildOrderQuery,
  filterQueryString,
  groupByDay,
  type OrderFilterParams,
} from "@/lib/admin-orders";

export const dynamic = "force-dynamic";

type AdminPageProps = { searchParams: OrderFilterParams };

const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-sapin focus:outline-none focus:ring-2 focus:ring-sapin/20";

export default async function AdminOrdersPage({
  searchParams,
}: AdminPageProps) {
  const built = buildOrderQuery(searchParams);
  const { q, residence, audience, type, mode, periode, range, orderBy } = built;
  const etat =
    searchParams.etat === "afaire" || searchParams.etat === "fait"
      ? searchParams.etat
      : undefined;
  const where = await withEtat(built.where, etat);
  const page = Math.max(1, Number(searchParams.page) || 1);
  const terrain = mode !== "commande";
  // Vue terrain (arrivées/départs) : tout sur une page.
  const PAGE_SIZE = terrain ? 500 : 50;

  const [bookings, count, totals, lines, skiOrders, lingeOrders] =
    await Promise.all([
      prisma.booking.findMany({
        where,
        include: { items: { include: { product: true } } },
        orderBy,
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
      prisma.booking.count({ where }),
      prisma.booking.aggregate({ where, _sum: { montantTotalCents: true } }),
      prisma.bookingItem.findMany({
        where: { booking: where },
        select: {
          unitPriceCents: true,
          quantity: true,
          product: { select: { category: true } },
        },
      }),
      prisma.booking.count({
        where: { ...where, items: { some: { product: { category: "ski" } } } },
      }),
      prisma.booking.count({
        where: {
          ...where,
          items: { some: { product: { category: { not: "ski" } } } },
        },
      }),
    ]);

  let caSki = 0;
  let caLinge = 0;
  for (const line of lines) {
    const amount = line.unitPriceCents * line.quantity;
    if (line.product.category === "ski") caSki += amount;
    else caLinge += amount;
  }
  const ca =
    type === "ski"
      ? caSki
      : type === "linge"
        ? caLinge
        : (totals._sum.montantTotalCents ?? 0);

  const base = {
    ...(q ? { q } : {}),
    ...(residence ? { residence } : {}),
    ...(audience ? { audience } : {}),
    ...(type ? { type } : {}),
    ...(etat ? { etat } : {}),
  };
  const href = (extra: Record<string, string>) =>
    `/admin?${new URLSearchParams({ ...base, sur: mode, ...extra }).toString()}`;

  const printHref = `/admin/impression?${filterQueryString(searchParams)}`;
  const exportHref = `/api/admin/commandes/export?${filterQueryString(searchParams)}`;
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const pageHref = (p: number) =>
    `/admin?${filterQueryString(searchParams, { page: String(p) })}`;

  const groups = groupByDay(bookings, mode);
  const done = await preparedIds(bookings.map((b) => b.id));
  const nbDone = bookings.filter((b) => done.has(b.id)).length;

  return (
    <section className="pb-10">
      {/* Titre + actions */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ardoise sm:text-3xl">Commandes</h1>
          <p className="mt-1 text-sm capitalize text-slate-600">
            {MODES.find((m) => m.key === mode)?.label} · {range.label}
            {bookings.length > 0 && (
              <span className="normal-case">
                {" "}
                · <strong>{nbDone}</strong> préparée{nbDone > 1 ? "s" : ""} sur{" "}
                {bookings.length}
              </span>
            )}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Link
            href={printHref}
            target="_blank"
            className="flex-1 rounded-lg bg-sapin px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-primary-dark sm:flex-none"
          >
            Imprimer la liste
          </Link>
          <a
            href={exportHref}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-ardoise hover:bg-slate-50 sm:flex-none"
          >
            Export Excel
          </a>
        </div>
      </div>

      {/* Filtres */}
      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Rechercher par
        </p>
        <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1">
          {MODES.map((m) => (
            <Link
              key={m.key}
              href={href({ sur: m.key })}
              title={m.hint}
              className={`shrink-0 rounded-lg border px-4 py-2 text-sm font-semibold ${
                mode === m.key
                  ? "border-sapin bg-sapin text-white"
                  : "border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {m.label}
            </Link>
          ))}
        </div>

        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Période
        </p>
        <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1">
          {PERIODES.map((p) => (
            <Link
              key={p.key}
              href={href({ periode: p.key })}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${
                periode === p.key
                  ? "border-ardoise bg-ardoise text-white"
                  : "border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {p.label}
            </Link>
          ))}
        </div>

        <form className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-12">
          <input type="hidden" name="sur" value={mode} />
          <label className="text-sm text-slate-600 lg:col-span-2">
            Du
            <input
              type="date"
              name="du"
              defaultValue={searchParams.du ?? ""}
              className={`${field} mt-1`}
            />
          </label>
          <label className="text-sm text-slate-600 lg:col-span-2">
            Au
            <input
              type="date"
              name="au"
              defaultValue={searchParams.au ?? ""}
              className={`${field} mt-1`}
            />
          </label>
          <label className="text-sm text-slate-600 sm:col-span-2 lg:col-span-4">
            Recherche
            <input
              name="q"
              defaultValue={q ?? ""}
              placeholder="Nom, email, tél., n° de commande…"
              className={`${field} mt-1`}
            />
          </label>
          <label className="text-sm text-slate-600 lg:col-span-2">
            Station
            <select
              name="residence"
              defaultValue={residence ?? ""}
              className={`${field} mt-1`}
            >
              <option value="">Toutes</option>
              <option value="arc_1800">Arc 1800</option>
              <option value="arc_2000">Arc 2000</option>
            </select>
          </label>
          <label className="text-sm text-slate-600 lg:col-span-2">
            Type
            <select
              name="type"
              defaultValue={type ?? ""}
              className={`${field} mt-1`}
            >
              <option value="">Ski + linge</option>
              <option value="ski">Ski uniquement</option>
              <option value="linge">Linge et services</option>
            </select>
          </label>
          <label className="text-sm text-slate-600 lg:col-span-2">
            État
            <select
              name="etat"
              defaultValue={etat ?? ""}
              className={`${field} mt-1`}
            >
              <option value="">Toutes</option>
              <option value="afaire">À préparer</option>
              <option value="fait">Préparées</option>
            </select>
          </label>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-12 lg:justify-end">
            <Link
              href={`/admin?sur=${mode}`}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Réinitialiser
            </Link>
            <button className="flex-1 rounded-lg bg-ardoise px-6 py-2 text-sm font-semibold text-white hover:opacity-90 sm:flex-none">
              Appliquer
            </button>
          </div>
        </form>
      </div>

      {/* Chiffres clés */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label={mode === "arrivee" ? "Arrivées" : mode === "depart" ? "Départs" : "Commandes"}
          value={String(count)}
        />
        <Stat
          label={`CA TTC${type === "ski" ? " · ski" : type === "linge" ? " · linge" : ""}`}
          value={formatEuros(ca)}
        />
        <Stat
          label="Avec du ski"
          value={String(skiOrders)}
          tone="emerald"
          sub={type ? undefined : formatEuros(caSki)}
        />
        <Stat
          label="Linge / services"
          value={String(lingeOrders)}
          tone="sky"
          sub={type ? undefined : formatEuros(caLinge)}
        />
      </div>

      {/* Résultats */}
      {bookings.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
          Aucune commande pour ces critères.
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {groups.map((g) => (
            <div key={g.key}>
              {(
                <h2 className="mb-2 flex items-center gap-3 text-sm font-semibold text-ardoise">
                  <span>{g.label}</span>
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-700">
                    {g.items.length}
                  </span>
                  <span className="h-px flex-1 bg-slate-200" />
                </h2>
              )}

              {/* Mobile : cartes */}
              <div className="space-y-3 md:hidden">
                {g.items.map((b) => (
                  <article
                    key={b.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-500">
                          Commande n° {b.orderNumber}
                        </p>
                        <p className="truncate text-base font-semibold text-ardoise">
                          {b.clientNom}
                        </p>
                        {b.clientTelephone && (
                          <a
                            href={`tel:${b.clientTelephone}`}
                            className="text-sm text-sapin"
                          >
                            {b.clientTelephone}
                          </a>
                        )}
                      </div>
                      <p className="shrink-0 font-semibold text-ardoise">
                        {formatEuros(b.montantTotalCents)}
                      </p>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Arrivée</dt>
                        <dd className="font-semibold">
                          {format(b.dateArrivee, "EEE d MMM", { locale: fr })}
                          {b.creneauLivraison ? ` · ${b.creneauLivraison}` : ""}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Départ</dt>
                        <dd className="font-semibold">
                          {format(b.dateDepart, "EEE d MMM", { locale: fr })}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-xs text-slate-500">Lieu</dt>
                        <dd>
                          {residenceLabel(b.residence)}
                          {b.propertyReference ? ` · ${b.propertyReference}` : ""}
                        </dd>
                      </div>
                    </dl>
                    <ItemList b={b} className="mt-3" />
                    <PreparedToggle
                      id={b.id}
                      done={done.has(b.id)}
                      className="mt-3 w-full"
                    />
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Link
                        href={`/admin/commandes/${b.id}`}
                        className="rounded-lg border border-slate-300 py-2.5 text-center text-sm font-semibold text-sapin"
                      >
                        Détail
                      </Link>
                      <Link
                        href={`/admin/impression?id=${b.id}&vue=fiches`}
                        className="rounded-lg border border-slate-300 py-2.5 text-center text-sm font-semibold text-sapin"
                      >
                        Imprimer
                      </Link>
                    </div>
                  </article>
                ))}
              </div>

              {/* Ordinateur / tablette : tableau */}
              <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
                <table className="w-full table-fixed text-left text-sm">
                  <colgroup>
                    <col className="w-[6%]" />
                    <col className="w-[12%]" />
                    <col className="w-[10%]" />
                    <col className="w-[19%]" />
                    <col className="w-[28%]" />
                    <col className="w-[11%]" />
                    <col className="w-[14%]" />
                  </colgroup>
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">N°</th>
                      <th className="px-4 py-3">Arrivée</th>
                      <th className="px-4 py-3">Départ</th>
                      <th className="px-4 py-3">Client</th>
                      <th className="px-4 py-3">Commande</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-center">État</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((b) => (
                      <tr
                        key={b.id}
                        className="border-t border-slate-100 align-top hover:bg-slate-50/60"
                      >
                        <td className="px-4 py-3 font-semibold">
                          {b.orderNumber}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">
                            {format(b.dateArrivee, "EEE d MMM", { locale: fr })}
                          </p>
                          {b.creneauLivraison && (
                            <p className="text-slate-600">{b.creneauLivraison}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {format(b.dateDepart, "EEE d MMM", { locale: fr })}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ardoise">
                            {b.clientNom}
                          </p>
                          {b.clientTelephone && (
                            <p className="text-slate-600">{b.clientTelephone}</p>
                          )}
                          <p className="mt-1 text-xs text-slate-500">
                            {residenceLabel(b.residence)}
                            {b.propertyReference
                              ? ` · ${b.propertyReference}`
                              : ""}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <ItemList b={b} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <p className="font-semibold">
                            {formatEuros(b.montantTotalCents)}
                          </p>
                          <Link
                            href={`/admin/commandes/${b.id}`}
                            className="mt-1 inline-block text-xs font-semibold text-sapin hover:underline"
                          >
                            Détail →
                          </Link>
                          <Link
                            href={`/admin/impression?id=${b.id}&vue=fiches`}
                            className="ml-3 inline-block text-xs font-semibold text-sapin hover:underline"
                          >
                            Imprimer
                          </Link>
                        </td>
                        <td className="px-2 py-3 text-center">
                          <PreparedToggle id={b.id} done={done.has(b.id)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4 text-sm">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="font-semibold text-sapin">
              ← Précédent
            </Link>
          )}
          <span>
            Page {page} / {pages}
          </span>
          {page < pages && (
            <Link href={pageHref(page + 1)} className="font-semibold text-sapin">
              Suivant →
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "emerald" | "sky";
}) {
  const bg =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50"
      : tone === "sky"
        ? "border-sky-200 bg-sky-50"
        : "border-slate-200 bg-white";
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${bg}`}>
      <p className="text-xs text-slate-600">{label}</p>
      <p className="mt-1 text-xl font-semibold text-ardoise sm:text-2xl">
        {value}
      </p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

type ItemBooking = {
  items: {
    id: string;
    quantity: number;
    rentalDays?: number | null;
    product: { name: string; category: string };
  }[];
};

function ItemList({ b, className = "" }: { b: ItemBooking; className?: string }) {
  return (
    <ul className={`space-y-1 text-sm text-slate-800 ${className}`}>
      {b.items.map((i) => (
        <li key={i.id} className="flex items-start gap-2">
          <span
            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
              i.product.category === "ski" ? "bg-emerald-500" : "bg-sky-500"
            }`}
          />
          <span>
            <strong className="tabular-nums">{i.quantity} ×</strong>{" "}
            {withRentalDays(i.product.name, i.rentalDays)}
          </span>
        </li>
      ))}
    </ul>
  );
}
