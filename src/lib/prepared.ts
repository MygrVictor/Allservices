import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Suivi « préparée / à préparer » des commandes.
 * Stocké dans la table Setting (une ligne `prepared:<id>` par commande préparée),
 * ce qui évite toute migration de la table des commandes.
 */
const PREFIX = "prepared:";

export async function preparedIds(ids?: string[]): Promise<Set<string>> {
  const rows = await prisma.setting.findMany({
    where: ids
      ? { key: { in: ids.map((id) => PREFIX + id) } }
      : { key: { startsWith: PREFIX } },
    select: { key: true },
  });
  return new Set(rows.map((r) => r.key.slice(PREFIX.length)));
}

export async function setPrepared(id: string, done: boolean) {
  const key = PREFIX + id;
  if (done) {
    const value = { at: new Date().toISOString() };
    await prisma.setting.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    });
  } else {
    await prisma.setting.deleteMany({ where: { key } });
  }
}

/** Ajoute le filtre « à préparer » / « préparées » (param `etat`) à un filtre Prisma. */
export async function withEtat(
  where: Prisma.BookingWhereInput,
  etat?: string,
): Promise<Prisma.BookingWhereInput> {
  if (etat !== "afaire" && etat !== "fait") return where;
  const ids = [...(await preparedIds())];
  return {
    AND: [where, etat === "fait" ? { id: { in: ids } } : { id: { notIn: ids } }],
  };
}
