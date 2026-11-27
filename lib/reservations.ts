import { Prisma } from "../generated/prisma/client.ts";
import { db } from "./db.ts";
import { type BookingWindow, type FieldErrors, windowErrors } from "./reservation-fields.ts";

export type BookingState = { errors?: FieldErrors; message?: string };

export async function availableTables(window: BookingWindow) {
  if (Object.keys(windowErrors(window)).length) return [];

  return db.diningTable.findMany({
    where: {
      locationId: window.locationId,
      reservations: {
        none: { reservation: { day: window.day, start: { lt: window.end }, end: { gt: window.start } } },
      },
    },
    orderBy: { number: "asc" },
    select: { id: true, number: true, capacity: true },
  });
}

const conflict = { errors: { tables: "Mindestens ein Tisch ist inzwischen belegt. Wähle freie Tische aus." } };

export async function createReservation(form: FormData): Promise<BookingState & { day?: string; id?: number }> {
  const read = (name: string) => String(form.get(name) ?? "").trim();
  const window = { locationId: read("locationId"), day: read("day"), start: read("start"), end: read("end") };
  const errors = windowErrors(window);
  const partySize = Number(read("partySize"));
  const source = read("source");
  const guestName = read("guestName");
  const tableIds = [...new Set(form.getAll("tableId").map(Number))];

  if (!Number.isSafeInteger(partySize) || partySize < 1) errors.partySize = "Gib eine ganze Personenzahl ab 1 ein.";
  if (source !== "PHONE" && source !== "GOOGLE") errors.source = "Wähle Telefon oder Google.";
  if (guestName.length > 120) errors.guestName = "Der Name darf höchstens 120 Zeichen haben.";
  if (!tableIds.length || tableIds.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    errors.tables = "Wähle mindestens einen Tisch aus.";
  }
  if (Object.keys(errors).length || (source !== "PHONE" && source !== "GOOGLE")) return { errors };

  const location = await db.location.findUnique({
    where: { id: window.locationId },
    select: { tables: { where: { id: { in: tableIds } }, select: { capacity: true } } },
  });
  if (!location) return { errors: { locationId: "Wähle einen gültigen Standort." } };
  if (location.tables.length !== tableIds.length) {
    return { errors: { tables: "Alle ausgewählten Tische müssen zum gewählten Standort gehören." } };
  }
  if (location.tables.reduce((total, table) => total + table.capacity, 0) < partySize) {
    return { errors: { tables: "Die ausgewählten Tische haben zusammen zu wenige Plätze." } };
  }

  async function hasConflict() {
    const freeIds = new Set((await availableTables(window)).map((table) => table.id));
    return tableIds.some((id) => !freeIds.has(id));
  }

  if (await hasConflict()) return conflict;

  try {
    const reservation = await db.reservation.create({
      select: { id: true },
      data: {
        ...window, partySize, source, guestName: guestName || null,
        tables: { create: tableIds.map((tableId) => ({ tableId })) },
      },
    });
    return { day: window.day, id: reservation.id };
  } catch (error) {
    // The SQLite adapter reports a trigger abort as a constraint violation.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003" && await hasConflict()) {
      return conflict;
    }
    throw error;
  }
}
