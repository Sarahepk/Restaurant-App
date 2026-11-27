import { CalendarDays, CheckCircle2, Clock3, MapPin, Utensils, Users } from "lucide-react";
import { db } from "../lib/db";
import { isBookingDay, sourceLabels, todayInBerlin } from "../lib/reservation-fields";
import { ReservationForm } from "./reservation-form";

export const dynamic = "force-dynamic";

type Query = { day?: string; saved?: string };

export default async function Home({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const day = typeof query.day === "string" && isBookingDay(query.day) ? query.day : todayInBerlin();
  const [locations, reservations] = await Promise.all([
    db.location.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.reservation.findMany({
      where: { day },
      include: { tables: { include: { table: true }, orderBy: { table: { number: "asc" } } } },
      orderBy: [{ start: "asc" }, { id: "asc" }],
    }),
  ]);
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
        <h1>Reservierungen</h1>
        {reservations.some((booking) => String(booking.id) === query.saved) && <p className="success" role="status">
          <CheckCircle2 size={19} aria-hidden="true" /> Die Reservierung wurde gespeichert.
        </p>}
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
                        </li>
                      ))}
                    </ul>}
                </section>
              );
            })}
          </section>
          <ReservationForm key={day + ":" + (query.saved ?? "")} locations={locations} day={day} />
        </div>
      </main>
    </>
  );
}
