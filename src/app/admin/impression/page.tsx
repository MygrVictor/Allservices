import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { formatEuros, withRentalDays } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { residenceLabel } from "@/lib/admin";
import {
  MODES,
  buildOrderQuery,
  filterQueryString,
  groupByDay,
  type OrderFilterParams,
} from "@/lib/admin-orders";
import { preparedIds, withEtat } from "@/lib/prepared";
import { PrintButton } from "@/components/print-button";

export const dynamic = "force-dynamic";

type Props = { searchParams: OrderFilterParams & { vue?: string } };

export default async function PrintOrdersPage({ searchParams }: Props) {
  const built = buildOrderQuery(searchParams);
  const { residence, type, mode, range, orderBy } = built;
  const fiches = searchParams.vue === "fiches";
  const etat =
    searchParams.etat === "afaire" || searchParams.etat === "fait"
      ? searchParams.etat
      : undefined;
  // Impression d'une seule commande : on ignore période et filtres.
  const single = searchParams.id;
  const where = single ? { id: single } : await withEtat(built.where, etat);

  const bookings = await prisma.booking.findMany({
    where,
    include: { items: { include: { product: true } } },
    orderBy,
    take: 1000,
  });
  const groups = groupByDay(bookings, mode);
  const done = await preparedIds(bookings.map((b) => b.id));
  const modeLabel = MODES.find((m) => m.key === mode)?.label ?? "Commandes";
  const subtitle = single
    ? "Fiche de commande"
    : [
    range.label,
    residence ? residenceLabel(residence) : "Toutes stations",
    type === "ski" ? "Ski uniquement" : type === "linge" ? "Linge et services" : null,
    etat === "afaire" ? "À préparer" : etat === "fait" ? "Préparées" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const back = `/admin?${filterQueryString({ ...searchParams, vue: undefined } as OrderFilterParams)}`;
  const vueHref = (v: string) =>
    `/admin/impression?${filterQueryString(searchParams, { vue: v })}`;

  return (
    <div className="pb-10">
      {/* Format de page */}
      <style>{`@page { size: A4 ${fiches ? "portrait" : "landscape"}; margin: 10mm; }
        @media print { html, body { background: #fff !important; } }`}</style>

      {/* Barre d'outils (écran uniquement) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={back} className="text-sm font-semibold text-sapin">
          ← Retour aux commandes
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 text-sm font-semibold">
            <Link
              href={vueHref("liste")}
              className={`px-4 py-2 ${!fiches ? "bg-ardoise text-white" : "bg-white text-slate-700"}`}
            >
              Liste
            </Link>
            <Link
              href={vueHref("fiches")}
              className={`px-4 py-2 ${fiches ? "bg-ardoise text-white" : "bg-white text-slate-700"}`}
            >
              Fiches
            </Link>
          </div>
          <PrintButton label="Imprimer / PDF" />
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500 print:hidden">
        {fiches
          ? "Une fiche par commande (format portrait), pratique pour préparer et cocher."
          : "Liste regroupée par jour (format paysage), idéale pour le week-end."}{" "}
        {bookings.length >= 1000 && "Limité aux 1000 premières commandes."}
      </p>

      {/* Document */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm print:mt-0 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-end justify-between gap-4 border-b-2 border-slate-800 pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
              All Services Montagne
            </p>
            <h1 className="text-2xl font-bold text-slate-900">
              {single ? "Commande" : modeLabel}
            </h1>
            <p className="text-sm capitalize text-slate-700">{subtitle}</p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p className="text-lg font-bold text-slate-900">
              {bookings.length} commande{bookings.length > 1 ? "s" : ""}
            </p>
            <p>Édité le {format(new Date(), "dd/MM/yyyy à HH:mm", { locale: fr })}</p>
          </div>
        </header>

        {bookings.length === 0 && (
          <p className="py-10 text-center text-slate-600">
            Aucune commande pour ces critères.
          </p>
        )}

        {!fiches &&
          groups.map((g) => (
            <section key={g.key} className="mt-5 break-inside-auto">
              <h2 className="mb-1 flex items-baseline justify-between bg-slate-800 px-3 py-1.5 text-sm font-bold text-white print:[print-color-adjust:exact]">
                <span>{g.label}</span>
                <span className="text-xs font-semibold opacity-80">
                  {g.items.length} commande{g.items.length > 1 ? "s" : ""}
                </span>
              </h2>
              <table className="w-full table-fixed border-collapse text-[12px] leading-snug">
                <colgroup>
                  <col className="w-[4%]" />
                  <col className="w-[6%]" />
                  <col className="w-[11%]" />
                  <col className="w-[10%]" />
                  <col className="w-[16%]" />
                  <col className="w-[14%]" />
                  <col className="w-[39%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-slate-400 text-left text-[10px] uppercase tracking-wide text-slate-600">
                    <th className="py-1.5">Fait</th>
                    <th>N°</th>
                    <th>Arrivée</th>
                    <th>Départ</th>
                    <th>Client</th>
                    <th>Lieu</th>
                    <th>Commande</th>
                  </tr>
                </thead>
                <tbody>
                  {g.items.map((b) => (
                    <tr
                      key={b.id}
                      className="break-inside-avoid border-b border-slate-300 align-top"
                    >
                      <td className="py-2">
                        <Box checked={done.has(b.id)} />
                      </td>
                      <td className="py-2 font-bold">{b.orderNumber}</td>
                      <td className="py-2 pr-2">
                        <p className="font-semibold">
                          {format(b.dateArrivee, "EEE d/MM", { locale: fr })}
                        </p>
                        {b.creneauLivraison && <p>{b.creneauLivraison}</p>}
                      </td>
                      <td className="py-2 pr-2 font-semibold">
                        {format(b.dateDepart, "EEE d/MM", { locale: fr })}
                      </td>
                      <td className="py-2 pr-2">
                        <p className="font-semibold">{b.clientNom}</p>
                        {b.clientTelephone && <p>{b.clientTelephone}</p>}
                      </td>
                      <td className="py-2 pr-2">
                        <p>{residenceLabel(b.residence)}</p>
                        {b.propertyReference && (
                          <p className="font-semibold">{b.propertyReference}</p>
                        )}
                      </td>
                      <td className="py-2">
                        <ul>
                          {b.items.map((i) => (
                            <li key={i.id}>
                              <strong>{i.quantity} ×</strong>{" "}
                              {withRentalDays(i.product.name, i.rentalDays)}
                            </li>
                          ))}
                        </ul>
                        {b.notes && (
                          <p className="mt-1 italic">Note : {b.notes}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}

        {fiches &&
          groups.map((g) => (
            <section key={g.key} className="mt-5">
              <h2 className="bg-slate-800 px-3 py-1.5 text-sm font-bold text-white print:[print-color-adjust:exact]">
                {g.label} — {g.items.length} commande
                {g.items.length > 1 ? "s" : ""}
              </h2>
              <div className="mt-3 space-y-3">
                {g.items.map((b) => (
                  <article
                    key={b.id}
                    className="break-inside-avoid rounded-md border-2 border-slate-700 text-sm"
                  >
                    <div className="flex items-center justify-between gap-3 border-b-2 border-slate-700 bg-slate-100 px-3 py-2 print:[print-color-adjust:exact]">
                      <p className="text-base font-bold">
                        N° {b.orderNumber} · {b.clientNom}
                      </p>
                      <p className="flex items-center gap-2 font-semibold">
                        {b.clientTelephone ?? ""}
                        <span className="flex items-center gap-1 text-xs font-bold uppercase">
                          <Box checked={done.has(b.id)} /> Préparée
                        </span>
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-3 px-3 py-2">
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">
                          Arrivée
                        </p>
                        <p className="font-semibold">
                          {format(b.dateArrivee, "EEEE d MMMM", { locale: fr })}
                        </p>
                        {b.creneauLivraison && <p>{b.creneauLivraison}</p>}
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">
                          Départ
                        </p>
                        <p className="font-semibold">
                          {format(b.dateDepart, "EEEE d MMMM", { locale: fr })}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-500">
                          Lieu
                        </p>
                        <p className="font-semibold">
                          {residenceLabel(b.residence)}
                        </p>
                        {b.propertyReference && <p>{b.propertyReference}</p>}
                      </div>
                    </div>
                    <table className="w-full border-t border-slate-300 text-sm">
                      <tbody>
                        {b.items.map((i) => (
                          <tr key={i.id} className="border-b border-slate-200">
                            <td className="w-8 py-1.5 pl-3">
                              <Box checked={done.has(b.id)} />
                            </td>
                            <td className="w-12 font-bold">{i.quantity} ×</td>
                            <td className="py-1.5">
                              {withRentalDays(i.product.name, i.rentalDays)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="flex items-end justify-between gap-4 px-3 py-2">
                      <p className="italic">
                        {b.notes ? `Note : ${b.notes}` : ""}
                      </p>
                      <p className="whitespace-nowrap text-xs text-slate-600">
                        Total {formatEuros(b.montantTotalCents)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
      </div>
    </div>
  );
}

function Box({ checked }: { checked: boolean }) {
  return (
    <span className="inline-flex h-4 w-4 items-center justify-center border-2 border-slate-700 text-[11px] font-black leading-none">
      {checked ? "✓" : ""}
    </span>
  );
}
