import { Armchair, CalendarDays, CheckCircle2, Clock3, MapPin, Utensils, Users } from "lucide-react";
import { db } from "../lib/db";
import { berlinBookingTime, isBookingDay, sourceLabels } from "../lib/reservation-fields";
import { blocksAfter, canConfirmArrival, releaseNoShows } from "../lib/reservations";
import { markArrived } from "./actions";
import { RefreshOverview } from "./refresh-overview";
import { ReservationForm } from "./reservation-form";

export const dynamic = "force-dynamic";

type Query = { day?: string; saved?: string; walkIn?: string; arrival?: string };

const statusLabels = {
  EXPECTED: "Erwartet",
  ARRIVED: "Angekommen",
  NO_SHOW: "Nicht erschienen",
  HISTORICAL: "Beendet · Ankunft unbekannt",
};

export default async function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const instant = new Date();
  const now = berlinBookingTime(instant);
  const day = typeof query.day === "string" && isBookingDay(query.day) ? query.day : now.day;
  await releaseNoShows(instant);
  const [locations, reservations] = await Promise.all([
    db.location.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true, name: true,
        tables: {
          orderBy: { number: "asc" },
          select: {
            id: true, number: true, capacity: true,
            reservations: {
              where: { reservation: { day: now.day, start: { lte: now.start }, ...blocksAfter(now.start) } },
              select: { reservationId: true },
              take: 1,
            },
          },
        },
      },
    }),
    db.reservation.findMany({
      where: { day },
      include: { tables: { include: { table: true }, orderBy: { table: { number: "asc" } } } },
      orderBy: [{ start: "asc" }, { id: "asc" }],
    }),
  ]);
  const saved = reservations.find((booking) => String(booking.id) === query.saved);
  const walkInLocation = locations.find((location) => location.id === query.walkIn);
  const dateLabel = new Intl.DateTimeFormat("de-DE", { dateStyle: "full", timeZone: "UTC" }).format(new Date(day));

  return (
    <>
      <header className="topbar">
        <div className="shell topbar-inner">
          <a className="brand" href="/"><Utensils size={19} aria-hidden="true" /> Bella Vista</a>
          <span className="nav-item" aria-current="page">Reservierungen</span>
        </div>
      </header>
      <main className="shell workspace">
        <RefreshOverview />
        <h1>Reservierungen</h1>
        {saved && <p className="success" role="status">
          <CheckCircle2 size={19} aria-hidden="true" /> {saved.source === "WALK_IN" ? "Der Walk-in wurde gespeichert." : "Die Reservierung wurde gespeichert."}
        </p>}
        <section className="panel occupancy" aria-labelledby="occupancy-title">
          <div className="overview-header">
            <div className="section-heading">
              <span className="section-icon"><Armchair size={19} aria-hidden="true" /></span>
              <div><h2 id="occupancy-title">Aktuelle Tischbelegung</h2><p className="muted">Stand {now.start} Uhr</p></div>
            </div>
            <form action="/">
              <input type="hidden" name="day" value={day} />
              <button className="secondary" type="submit">Aktualisieren</button>
            </form>
          </div>
          <div className="occupancy-locations">
            {locations.map((location) => {
              const freeSeats = location.tables.reduce((total, table) =>
                total + (table.reservations.length ? 0 : table.capacity), 0);
              return (
                <section key={location.id} className="location" aria-labelledby={location.id + "-occupancy-title"}>
                  <h3 id={location.id + "-occupancy-title"}><MapPin size={17} aria-hidden="true" /> {location.name}</h3>
                  <p className="muted">{freeSeats} freie Plätze</p>
                  {location.tables.length ? <ul className="occupancy-tables">
                    {location.tables.map((table) => (
                      <li key={table.id}>
                        <span>Tisch {table.number}<small>{table.capacity} Plätze</small></span>
                        <span className="source" data-occupied={Boolean(table.reservations.length)}>
                          {table.reservations.length ? "Belegt" : "Frei"}
                        </span>
                      </li>
                    ))}
                  </ul> : <p className="empty">Für diesen Standort sind noch keine Tische hinterlegt.</p>}
                  <a className="secondary occupancy-action" href={`/?day=${now.day}&walkIn=${encodeURIComponent(location.id)}#booking-title`}>
                    Walk-in erfassen
                  </a>
                </section>
              );
            })}
          </div>
        </section>
        <div className="workspace-grid">
          <section className="panel overview" aria-labelledby="overview-title">
            <div className="overview-header">
              <div className="section-heading">
                <span className="section-icon"><CalendarDays size={19} aria-hidden="true" /></span>
                <div><h2 id="overview-title">Tagesübersicht</h2><p className="muted">{dateLabel}</p></div>
              </div>
              <form className="date-filter">
                <label className="sr-only" htmlFor="overview-day">Datum der Tagesübersicht</label>
                <input id="overview-day" name="day" type="date" defaultValue={day} required />
                <button className="secondary" type="submit">Anzeigen</button>
              </form>
            </div>
            {query.arrival === "confirmed" && <p className="success" role="status">Die Ankunft wurde bestätigt.</p>}
            {query.arrival === "closed" && <p className="empty" role="status">Die Ankunft kann für diese Reservierung gerade nicht bestätigt werden.</p>}
            {locations.map((location) => {
              const bookings = reservations.filter((reservation) => reservation.locationId === location.id);
              return (
                <section className="location" key={location.id} aria-labelledby={location.id + "-title"}>
                  <h3 id={location.id + "-title"}><MapPin size={17} aria-hidden="true" /> {location.name}</h3>
                  {bookings.length === 0 ? <p className="empty">Für diesen Tag sind keine Reservierungen eingetragen.</p>
                    : <ul className="bookings">
                      {bookings.map((booking) => (
                        <li key={booking.id} className="booking">
                          <div className="booking-time"><Clock3 size={15} aria-hidden="true" />
                            <span>{booking.start}–{booking.end} Uhr</span>
                          </div>
                          <div className="booking-details">
                            <strong>{booking.guestName || "Ohne Gastname"}</strong>
                            <span>{booking.tables.map(({ table }) => "Tisch " + table.number).join(" · ")}</span>
                          </div>
                          <span className="booking-people" aria-label={booking.partySize + " Personen"}>
                            <Users size={16} aria-hidden="true" /> {booking.partySize}
                          </span>
                          <span className="source" data-source={booking.source}>{sourceLabels[booking.source]}</span>
                          <div className="booking-status">
                            <span className="source" data-status={booking.status}>
                              {booking.status === "EXPECTED" && (booking.day < now.day ||
                                (booking.day === now.day && booking.end <= now.start))
                                ? "Buchungszeit beendet" : statusLabels[booking.status]}
                            </span>
                            {canConfirmArrival(booking, instant) && (
                              <form action={markArrived}>
                                <input name="id" type="hidden" value={booking.id} />
                                <input name="day" type="hidden" value={day} />
                                <button className="secondary" type="submit">Ankunft bestätigen</button>
                              </form>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>}
                </section>
              );
            })}
          </section>
          <ReservationForm key={JSON.stringify([day, query.saved, walkInLocation?.id])} locations={locations} day={day}
            walkIn={walkInLocation && { ...now, locationId: walkInLocation.id }} />
        </div>
      </main>
    </>
  );
}
