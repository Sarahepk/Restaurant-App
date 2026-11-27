"use server";

import { redirect } from "next/navigation";
import type { BookingWindow } from "../lib/reservation-fields";
import { availableTables, createReservation, type BookingState } from "../lib/reservations";

export async function loadAvailableTables(window: BookingWindow) {
  return availableTables(window);
}

export async function saveReservation(_previous: BookingState, form: FormData): Promise<BookingState> {
  let saved: Awaited<ReturnType<typeof createReservation>>;
  try {
    saved = await createReservation(form);
  } catch (error) {
    console.error("Reservierung konnte nicht gespeichert werden", error);
    return { message: "Die Reservierung konnte gerade nicht gespeichert werden. Bitte versuche es erneut." };
  }
  if (saved.day) redirect("/?day=" + saved.day + "&saved=" + saved.id);
  return saved;
}
