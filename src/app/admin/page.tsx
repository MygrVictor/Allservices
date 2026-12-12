import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { formatEuros, withRentalDays } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { residenceLabel } from "@/lib/admin";
import {
  MODES,
  PERIODES,
  buildOrderQuery,
  type OrderFilterParams,
} from "@/lib/admin-orders";
import { PrintButton } from "@/components/print-button";

export const dynamic = "force-dynamic";

type AdminPageProps = { searchParams: OrderFilterParams };

export default async function AdminOrdersPage({
  searchParams,
}: AdminPageProps) {
  const { q, residence, audience, type, date, mode, periode, range, where, orderBy } =
    buildOrderQuery(searchParams);
  const page = Math.max(1, Number(searchParams.page) || 1);
  const terrain = mode !== "commande";
  // Vue terrain (arrivées/départs) : tout sur une page pour pouvoir l'imprimer.
  const PAGE_SIZE = terrain ? 500 : 50;
  const modeInfo = MODES.find((m) => m.key === mode)!;

  const [bookings, count, totals, byStation, lines, skiOrders, lingeOrders] =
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
      prisma.booking.groupBy({
        by: ["residence"],
        where,
        _sum: { montantTotalCents: true },
        _count: { _all: true },
      }),
      // CA par type : somme des lignes (prix × quantité), ski à part.
      prisma.bookingItem.findMany({
        where: { booking: where },
        select: {
          unitPriceCents: true,
          quantity: true,
          booking: { select: { residence: true } },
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
  // CA par station, pour le type affiché (ski, linge ou les deux).
  const stationCa = new Map<string, number>();
  for (const line of lines) {
    const amount = line.unitPriceCents * line.quantity;
    const isSki = line.product.category === "ski";
    if (isSki) caSki += amount;
    else caLinge += amount;
    if (!type || (type === "ski") === isSki) {
      const key = line.booking.residence ?? "";
      stationCa.set(key, (stationCa.get(key) ?? 0) + amount);
    }
  }
  // Avec un filtre de type, le CA affiché est celui de ce type uniquement.
  const ca =
    type === "ski"
      ? caSki
      : type === "linge"
        ? caLinge
        : (totals._sum.montantTotalCents ?? 0);
  const panierMoyen = count > 0 ? Math.round(ca / count) : 0;

  const periodeHref = (key: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (residence) params.set("residence", residence);
    if (audience) params.set("audience", audience);
    if (type) params.set("type", type);
    if (date) params.set("date", date);
    params.set("sur", mode);
    params.set("periode", key);
    return `/admin?${params.toString()}`;
  };

  const modeHref = (key: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (residence) params.set("residence", residence);
    if (audience) params.set("audience", audience);
    if (type) params.set("type", type);
    params.set("sur", key);
    return `/admin?${params.toString()}`;
  };
  const exportHref = `/api/admin/commandes/export?${new URLSearchParams(
    Object.entries(searchParams).filter(([k, v]) => v && k !== "page") as [
      string,
      string,
    ][],
  ).toString()}`;

  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      if (v) params.set(k, v);
    }
    params.set("page", String(p));
    return `/admin?${params.toString()}`;
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl text-ardoise">Commandes</h1>
        <div className="flex gap-2 print:hidden">
          <PrintButton />
          <a
            href={exportHref}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-ardoise hover:bg-slate-50"
          >
            ⬇ Export Excel (CSV)
          </a>
        </div>
      </div>

      {/* Titre visible uniquement à l'impression */}
      <p className="hidden text-lg font-semibold capitalize print:block">
        {modeInfo.label} — {range.label}
        {residence ? ` — ${residenceLabel(residence)}` : ""} ({count})
      </p>

      {/* Sur quelle date filtrer */}
      <div className="mt-6 flex flex-wrap gap-2 print:hidden">
        {MODES.map((m) => (
          <Link
            key={m.key}
            href={modeHref(m.key)}
            title={m.hint}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
              mode === m.key
                ? "border-sapin bg-sapin text-white"
                : "border-slate-300 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {m.label}
          </Link>
        ))}
      </div>

      {/* Période */}
      <div className="mt-3 rounded-[18px] border border-slate-200 bg-white p-4 print:border-0 print:p-0">
        <div className="flex flex-wrap gap-2 print:hidden">
          {PERIODES.map((p) => (
            <Link
              key={p.key}
              href={periodeHref(p.key)}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                periode === p.key
                  ? "border-ardoise bg-ardoise text-white"
                  : "border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {p.label}
            </Link>
          ))}
        </div>
        <form className="mt-3 flex flex-wrap items-center gap-2 text-sm print:hidden">
          <input type="hidden" name="sur" value={mode} />
          {q && <input type="hidden" name="q" value={q} />}
          {residence && (
            <input type="hidden" name="residence" value={residence} />
          )}
          {audience && <input type="hidden" name="audience" value={audience} />}
          {type && <input type="hidden" name="type" value={type} />}
          <span className="text-slate-600">Période personnalisée :</span>
          <input
            type="date"
            name="du"
            defaultValue={searchParams.du ?? ""}
            className="rounded-lg border border-slate-300 px-2 py-1.5"
          />
          <span>→</span>
          <input
            type="date"
            name="au"
            defaultValue={searchParams.au ?? ""}
            className="rounded-lg border border-slate-300 px-2 py-1.5"
          />
          <button className="rounded-lg bg-ardoise px-3 py-1.5 text-white">
            Appliquer
          </button>
        </form>

        <p className="mt-4 text-sm capitalize text-slate-600 print:hidden">
          {modeInfo.label} · {range.label}
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-3 print:hidden">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">
              Chiffre d&apos;affaires TTC
              {type === "ski"
                ? " · Ski"
                : type === "linge"
                  ? " · Linge et services"
                  : ""}
            </p>
            <p className="text-2xl font-semibold text-ardoise">
              {formatEuros(ca)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Commandes payées</p>
            <p className="text-2xl font-semibold text-ardoise">{count}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Panier moyen</p>
            <p className="text-2xl font-semibold text-ardoise">
              {formatEuros(panierMoyen)}
            </p>
          </div>
        </div>
        {!type && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 print:hidden">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-sm text-emerald-900">
                Location de ski (Skiset)
              </p>
              <p className="text-2xl font-semibold text-ardoise">
                {formatEuros(caSki)}
              </p>
              <p className="text-xs text-slate-600">
                {skiOrders} commande{skiOrders > 1 ? "s" : ""} avec du ski
              </p>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
              <p className="text-sm text-sky-900">
                Linge, services et livraison
              </p>
              <p className="text-2xl font-semibold text-ardoise">
                {formatEuros(caLinge)}
              </p>
              <p className="text-xs text-slate-600">
                {lingeOrders} commande{lingeOrders > 1 ? "s" : ""} avec du linge
                / services
              </p>
            </div>
          </div>
        )}
        {byStation.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 print:hidden text-sm text-slate-700">
            {byStation.map((s) => (
              <li key={s.residence}>
                {residenceLabel(s.residence)} :{" "}
                <strong>
                  {formatEuros(stationCa.get(s.residence ?? "") ?? 0)}
                </strong>{" "}
                ({s._count._all} cmd)
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-slate-500 print:hidden">
          {mode === "commande"
            ? "Chiffres basés sur la date de commande."
            : "Chiffres basés sur les dates de séjour sélectionnées."}{" "}
          Une commande avec du ski et du linge compte dans les deux : le CA est
          réparti ligne par ligne.
        </p>
      </div>

      <form className="mt-6 grid gap-3 rounded-[18px] border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 print:hidden">
        <input type="hidden" name="sur" value={mode} />
        {periode !== "perso" && (
          <input type="hidden" name="periode" value={periode} />
        )}
        {searchParams.du && (
          <input type="hidden" name="du" value={searchParams.du} />
        )}
        {searchParams.au && (
          <input type="hidden" name="au" value={searchParams.au} />
        )}
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Nom, email, tél., n° commande…"
          className="rounded-lg border border-slate-300 px-3 py-2 lg:col-span-2"
        />
        <select
          name="residence"
          defaultValue={residence ?? ""}
          className="rounded-lg border border-slate-300 px-3 py-2"
        >
          <option value="">Toutes stations</option>
          <option value="arc_1800">Arc 1800</option>
          <option value="arc_2000">Arc 2000</option>
        </select>
        <select
          name="type"
          defaultValue={type ?? ""}
          className="rounded-lg border border-slate-300 px-3 py-2"
        >
          <option value="">Ski + linge</option>
          <option value="ski">Ski uniquement</option>
          <option value="linge">Linge et services</option>
        </select>
        <input
          name="date"
          type="date"
          title="Séjour en cours à cette date"
          defaultValue={date ?? ""}
          className="rounded-lg border border-slate-300 px-3 py-2"
        />
        <div className="flex gap-2">
          <button className="flex-1 rounded-lg bg-ardoise px-4 py-2 text-white">
            Filtrer
          </button>
          <Link
            href="/admin"
            title="Réinitialiser"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            ✕
          </Link>
        </div>
      </form>

      {/* Version imprimable : une fiche par commande, avec le détail des articles */}
      <div className="hidden print:block">
        {bookings.length === 0 && <p>Aucune commande pour ces critères.</p>}
        {bookings.map((b) => (
          <div
            key={b.id}
            className="break-inside-avoid border-b border-slate-400 py-3 text-sm"
          >
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-base font-bold">
                N° {b.orderNumber} — {b.clientNom}
                {b.clientTelephone ? ` — ${b.clientTelephone}` : ""}
              </p>
              <p className="whitespace-nowrap font-bold">
                {formatEuros(b.montantTotalCents)}
              </p>
            </div>
            <p className="mt-0.5">
              <strong>Arrivée</strong>{" "}
              {format(b.dateArrivee, "EEE dd/MM/yyyy", { locale: fr })}
              {b.creneauLivraison ? ` (${b.creneauLivraison})` : ""} ·{" "}
              <strong>Départ</strong>{" "}
              {format(b.dateDepart, "EEE dd/MM/yyyy", { locale: fr })} ·{" "}
              {residenceLabel(b.residence)}
              {b.propertyReference ? ` · ${b.propertyReference}` : ""}
            </p>
            <ul className="mt-1 list-disc pl-6">
              {b.items.map((i) => (
                <li key={i.id}>
                  <strong>{i.quantity} ×</strong>{" "}
                  {withRentalDays(i.product.name, i.rentalDays)}
                </li>
              ))}
            </ul>
            {b.notes && (
              <p className="mt-1 italic">Notes : {b.notes}</p>
            )}
          </div>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-[18px] border border-slate-200 bg-white print:hidden">
        <table className="w-full min-w-[860px] text-left text-sm print:min-w-0 print:text-xs">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3">N°</th>
              <th className="px-4 py-3">Arrivée</th>
              <th className="px-4 py-3">Départ</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Station / logement</th>
              <th className="px-4 py-3">Articles</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 print:hidden" />
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id} className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap px-4 py-3 font-semibold">
                  {b.orderNumber}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold">
                  {format(b.dateArrivee, "EEE dd/MM/yy", { locale: fr })}
                  {b.creneauLivraison && (
                    <p className="font-normal text-slate-600">
                      {b.creneauLivraison}
                    </p>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold">
                  {format(b.dateDepart, "EEE dd/MM/yy", { locale: fr })}
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ardoise">{b.clientNom}</p>
                  <p className="text-slate-600">{b.clientEmail}</p>
                  {b.clientTelephone && (
                    <p className="text-slate-600">{b.clientTelephone}</p>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {residenceLabel(b.residence)}
                  {b.propertyReference && (
                    <p className="text-slate-600">{b.propertyReference}</p>
                  )}
                  <p className="text-xs text-slate-400 print:hidden">
                    Commandé le {format(b.createdAt, "dd/MM/yy", { locale: fr })}
                  </p>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  <span className="mb-1 flex gap-1">
                    {b.items.some((i) => i.product.category === "ski") && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                        Ski
                      </span>
                    )}
                    {b.items.some((i) => i.product.category !== "ski") && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">
                        Linge
                      </span>
                    )}
                  </span>
                  {b.items
                    .map(
                      (i) =>
                        `${withRentalDays(i.product.name, i.rentalDays)} ×${i.quantity}`,
                    )
                    .join(", ")}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                  {formatEuros(b.montantTotalCents)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 print:hidden">
                  <Link
                    href={`/admin/commandes/${b.id}`}
                    className="font-semibold text-sapin hover:underline"
                  >
                    Détail →
                  </Link>
                </td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-slate-600"
                >
                  Aucune commande pour ces critères.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-4 text-sm print:hidden">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="text-sapin">
              ← Précédent
            </Link>
          )}
          <span>
            Page {page} / {pages}
          </span>
          {page < pages && (
            <Link href={pageHref(page + 1)} className="text-sapin">
              Suivant →
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
