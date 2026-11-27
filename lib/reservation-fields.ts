export type BookingWindow = {
  locationId: string;
  day: string;
  start: string;
  end: string;
};

export type FieldErrors = Partial<Record<keyof BookingWindow | "partySize" | "source" | "guestName" | "tables", string>>;

export const sourceLabels = { PHONE: "Telefon", GOOGLE: "Google" };

export function isBookingDay(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith("0000")) return false;
  const date = new Date(day);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === day;
}

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function windowErrors({ locationId, day, start, end }: BookingWindow): FieldErrors {
  return {
    ...(!locationId && { locationId: "Wähle einen Standort." }),
    ...(!isBookingDay(day) && { day: "Gib ein gültiges Datum ein." }),
    ...(!clock.test(start) && { start: "Gib die Ankunftszeit ein." }),
    ...(!clock.test(end) || end <= start
      ? { end: "Die Endzeit muss am selben Tag nach der Ankunft liegen." }
      : {}),
  };
}

export function todayInBerlin() {
  return new Intl.DateTimeFormat("fr-CA", {
    timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}
