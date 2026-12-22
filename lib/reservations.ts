import { selectedGuest, recordVisit } from "./guests.ts";
import { Prisma } from "../generated/prisma/client.ts";
import { db } from "./db.ts";
import { type BookingWindow, type FieldErrors, berlinBookingTime, windowErrors } from "./reservation-fields.ts";

export type BookingState = { errors?: FieldErrors; message?: string };

export async function availableTables(window: BookingWindow, now = new Date()) {
  if (Object.keys(windowErrors(window)).length) return [];
  await releaseNoShows(now);

  return db.diningTable.findMany({
    where: {
      locationId: window.locationId,
      reservations: {
        none: { reservation: { day: window.day, start: { lt: window.end }, ...blocksAfter(window.start) } },
      },
    },
    orderBy: { number: "asc" },
    select: { id: true, number: true, capacity: true },
  });
}

export function blocksAfter(time: string): Prisma.ReservationWhereInput {
  return {
    OR: [
      { releasedAt: null, end: { gt: time } },
      { releasedAt: { gt: time } },
    ],
  };
}

const noShowWaitMs = 2 * 60 * 60 * 1000;

function bookedStartTime({ day, start }: Pick<BookingWindow, "day" | "start">) {
  const wallTime = Date.parse(`${day}T${start}:00Z`);
  const berlinOffset = (instant: number) => {
    const local = berlinBookingTime(new Date(instant));
    return Date.parse(`${local.day}T${local.start}:00Z`) - instant;
  };
  // Use the first occurrence of a repeated hour and move skipped times forward.
  const earlierOffset = berlinOffset(wallTime - 86_400_000);
  const laterOffset = berlinOffset(wallTime + 86_400_000);
  const candidates = [wallTime - earlierOffset, wallTime - laterOffset].sort((a, b) => a - b);
  return candidates.find((instant) => instant + berlinOffset(instant) === wallTime)
    ?? wallTime - earlierOffset;
}

export async function releaseNoShows(now = new Date()) {
  const today = berlinBookingTime(now).day;
  const expected = await db.reservation.findMany({
    where: { status: "EXPECTED", source: { not: "WALK_IN" }, day: { lte: today } },
    select: { id: true, day: true, start: true, end: true },
  });
  for (const booking of expected) {
    const deadline = new Date(bookedStartTime(booking) + noShowWaitMs);
    if (deadline > now) continue;

    const cutoff = berlinBookingTime(deadline);
    const releasedAt = cutoff.day === booking.day && cutoff.start < booking.end ? cutoff.start : null;
    await db.reservation.updateMany({
      where: { id: booking.id, status: "EXPECTED" },
      data: { status: "NO_SHOW", releasedAt },
    });
  }
}

export function canConfirmArrival(
  booking: Pick<BookingWindow, "day" | "start"> & { status: string },
  now: Date,
) {
  if (booking.status !== "EXPECTED") return false;
  const elapsed = now.getTime() - bookedStartTime(booking);
  return elapsed >= 0 && elapsed < noShowWaitMs;
}

export async function confirmArrival(id: number, now = new Date()) {
  if (!Number.isSafeInteger(id) || id < 1) return false;
  const booking = await db.reservation.findUnique({ where: { id } });
  if (!booking) return false;
  if (booking.status === "ARRIVED") return true;
  if (!canConfirmArrival(booking, now)) return false;

  const result = await db.reservation.updateMany({
    where: { id, status: "EXPECTED" },
    data: { status: "ARRIVED" },
  });
  return result.count > 0;
}

const conflict = { errors: { tables: "Mindestens ein Tisch ist inzwischen belegt. Wähle freie Tische aus." } };

export async function createReservation(form: FormData): Promise<BookingState & { day?: string; id?: number }> {
  return saveBooking(form);
}

export async function createWalkIn(form: FormData, now = new Date()) {
  return saveBooking(form, now, berlinBookingTime(now));
}

async function saveBooking(
  form: FormData,
  now = new Date(),
  arrival?: Pick<BookingWindow, "day" | "start">,
): Promise<BookingState & { day?: string; id?: number }> {
  const read = (name: string) => String(form.get(name) ?? "").trim();
  const window = { locationId: read("locationId"), day: arrival?.day ?? read("day"), start: arrival?.start ?? read("start"), end: read("end") };
  const errors = windowErrors(window);
  const partySize = Number(read("partySize"));
  const source = arrival ? "WALK_IN" : read("source");
  const validSource = source === "PHONE" || source === "GOOGLE" || (arrival && source === "WALK_IN");
  const guestName = read("guestName");
  const tableIds = [...new Set(form.getAll("tableId").map(Number))];

  if (!Number.isSafeInteger(partySize) || partySize < 1) errors.partySize = "Gib eine ganze Personenzahl ab 1 ein.";
  if (!validSource) errors.source = "Wähle Telefon oder Google.";
  if (guestName.length > 120) errors.guestName = "Der Name darf höchstens 120 Zeichen haben.";
  if (!tableIds.length || tableIds.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    errors.tables = "Wähle mindestens einen Tisch aus.";
  }
  if (Object.keys(errors).length || !validSource) return { errors };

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
    const freeIds = new Set((await availableTables(window, now)).map((table) => table.id));
    return tableIds.some((id) => !freeIds.has(id));
  }

  if (await hasConflict()) return conflict;

  try {
    return await db.$transaction(async tx => {
      const guest = arrival ? await selectedGuest(tx, form) : null;
      if (arrival && form.get("guestId") && !guest) return { message: "Bitte den Stammgast erneut auswählen." };
      if (guest) await recordVisit(tx, guest.id, window.day, window.locationId);
      const reservation = await tx.reservation.create({
        select: { id: true },
        data: {
          ...window, partySize, source, guestName: guest?.name ?? (guestName || null),
          walkInGuest: guest ? { create: { guestId: guest.id } } : undefined,
          status: arrival ? "ARRIVED" : "EXPECTED",
          tables: { create: tableIds.map((tableId) => ({ tableId })) },
        },
      });
      return { day: window.day, id: reservation.id };
    });
  } catch (error) {
    // The SQLite adapter reports a trigger abort as a constraint violation.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003" && await hasConflict()) {
      return conflict;
    }
    throw error;
  }
}
