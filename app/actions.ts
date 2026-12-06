"use server";

import { redirect } from "next/navigation";
import { berlinBookingTime, isBookingDay, type BookingWindow } from "../lib/reservation-fields";
import { availableTables, confirmArrival, createReservation, createWalkIn, type BookingState } from "../lib/reservations";

export async function markArrived(form: FormData) {
  const requestedDay = String(form.get("day") ?? "");
  const day = isBookingDay(requestedDay) ? requestedDay : berlinBookingTime().day;
  const confirmed = await confirmArrival(Number(form.get("id")));
  redirect(`/?day=${day}&arrival=${confirmed ? "confirmed" : "closed"}#overview-title`);
}

export async function loadAvailableTables(window: BookingWindow) {
  return availableTables(window);
}

export async function saveReservation(_previous: BookingState, form: FormData): Promise<BookingState> {
  return saveBooking(createReservation, form);
}

export async function saveWalkIn(_previous: BookingState, form: FormData): Promise<BookingState> {
  return saveBooking(createWalkIn, form);
}

async function saveBooking(create: typeof createReservation, form: FormData): Promise<BookingState> {
  let saved: Awaited<ReturnType<typeof createReservation>>;
  try {
    saved = await create(form);
  } catch (error) {
    console.error("Reservierung konnte nicht gespeichert werden", error);
    return { message: "Die Reservierung konnte gerade nicht gespeichert werden. Bitte versuche es erneut." };
  }
  if (saved.day) redirect("/?day=" + saved.day + "&saved=" + saved.id);
  return saved;
}
