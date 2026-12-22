import type { Prisma } from "../generated/prisma/client.ts";
import { db } from "./db.ts";

export const memberFields = { id: true, name: true, phone: true, _count: { select: { visits: true } } } as const;

export function members() {
  return db.guest.findMany({ select: memberFields, orderBy: { name: "asc" } });
}

export async function selectedGuest(tx: Prisma.TransactionClient, form: FormData) {
  if (!form.get("guestId")) return null;
  const id = Number(form.get("guestId"));
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return null;
  return tx.guest.findUnique({ where: { id } });
}

export async function recordVisit(tx: Prisma.TransactionClient, guestId: number, day: string, locationId: string) {
  // The first location of the Berlin calendar day remains in the history.
  await tx.$executeRaw`INSERT INTO "Visit" ("guestId", "day", "locationId")
    VALUES (${guestId}, ${day}, ${locationId})
    ON CONFLICT ("guestId", "day") DO NOTHING`;
}
