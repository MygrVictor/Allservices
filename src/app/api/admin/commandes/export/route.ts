import { NextRequest, NextResponse } from "next/server";
import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { residenceLabel } from "@/lib/admin";
import { withRentalDays } from "@/lib/catalog";
import { withEtat } from "@/lib/prepared";
import { buildOrderQuery, type OrderFilterParams } from "@/lib/admin-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cell(v: string | number | null | undefined) {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  return `"${s.replace(/"/g, '""')}"`;
}

/** Export CSV (ouvrable dans Excel) des commandes filtrées. Protégé par le middleware admin. */
export async function GET(request: NextRequest) {
  const sp = Object.fromEntries(
    request.nextUrl.searchParams,
  ) as OrderFilterParams;
  const { where: baseWhere, orderBy, mode } = buildOrderQuery(sp);
  const where = await withEtat(baseWhere, sp.etat);

  const bookings = await prisma.booking.findMany({
    where,
    orderBy,
    include: { items: { include: { product: true } } },
  });

  const header = [
    "N°",
    "Arrivée",
    "Départ",
    "Créneau",
    "Station",
    "Logement",
    "Client",
    "Téléphone",
    "Email",
    "Prestations",
    "Notes",
    "Total TTC (€)",
    "Commandé le",
  ];
  const rows = bookings.map((b) => [
    b.orderNumber,
    format(b.dateArrivee, "dd/MM/yyyy"),
    format(b.dateDepart, "dd/MM/yyyy"),
    b.creneauLivraison,
    residenceLabel(b.residence),
    b.propertyReference,
    b.clientNom,
    b.clientTelephone,
    b.clientEmail,
    b.items.map(
      (i) => `${withRentalDays(i.product.name, i.rentalDays)} x${i.quantity}`,
    ).join(" + "),
    b.notes,
    (b.montantTotalCents / 100).toFixed(2).replace(".", ","),
    format(b.createdAt, "dd/MM/yyyy HH:mm"),
  ]);

  // BOM + « ; » pour qu'Excel (FR) ouvre le fichier correctement.
  const csv =
    "﻿" +
    [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="commandes-${mode}-${format(new Date(), "yyyy-MM-dd")}.csv"`,
    },
  });
}
