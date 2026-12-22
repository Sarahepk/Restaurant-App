"use client";

import { CalendarPlus, Check, Armchair } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { reservationSources, windowErrors, type BookingWindow, type FieldErrors } from "../lib/reservation-fields";
import { GuestPicker } from "./guest-picker";
import type { Member } from "../lib/loyalty";
import { loadAvailableTables, saveReservation, saveWalkIn } from "./actions";

type Location = { id: string; name: string };
type Table = { id: number; number: string; capacity: number };

type FormProps = { guests: Member[]; locations: Location[]; day: string; walkIn?: Omit<BookingWindow, "end"> };

export function ReservationForm({ locations, day, walkIn, guests }: FormProps) {
  const [state, submit, pending] = useActionState(walkIn ? saveWalkIn : saveReservation, {});
  const [window, setWindow] = useState<BookingWindow>({ locationId: locations[0]?.id ?? "", day, start: "", ...walkIn, end: "" });
  const [partySize, setPartySize] = useState("2");
  const [source, setSource] = useState("PHONE");
  const [member, selectMember] = useState<Member | null>(null);
  const [guestName, setGuestName] = useState("");
  const [tables, setTables] = useState<Table[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const complete = !Object.keys(windowErrors(window)).length;

  useEffect(() => {
    if (!complete) return;
    let current = true;

    loadAvailableTables(window).then((result) => {
      if (!current) return;
      setTables(result);
      setSelected((ids) => ids.filter((id) => result.some((table) => table.id === id)));
      setLoading(false);
    }).catch(() => {
      if (!current) return;
      setLoadError(true);
      setLoading(false);
    });

    return () => { current = false; };
  }, [window, complete, reload, state.errors?.tables]);

  function changeWindow(field: keyof BookingWindow, value: string) {
    const nextWindow = { ...window, [field]: value };
    setWindow(nextWindow);
    setTables([]);
    setSelected([]);
    setLoadError(false);
    setLoading(!Object.keys(windowErrors(nextWindow)).length);
  }

  function fieldError(field: keyof FieldErrors) {
    return state.errors?.[field] ? <p className="field-error" id={field + "-error"}>{state.errors[field]}</p> : null;
  }

  function accessibility(field: keyof FieldErrors) {
    return {
      "aria-invalid": Boolean(state.errors?.[field]),
      "aria-describedby": state.errors?.[field] ? field + "-error" : undefined,
    };
  }

  const seats = tables.reduce((sum, table) => sum + (selected.includes(table.id) ? table.capacity : 0), 0);

  return (
    <section className="panel booking-panel" aria-labelledby="booking-title">
      <div className="section-heading">
        <span className="section-icon"><CalendarPlus size={19} aria-hidden="true" /></span>
        <div>
          <h2 id="booking-title">{walkIn ? "Walk-in erfassen" : "Neue Reservierung"}</h2>
          {walkIn && <a className="form-switch muted" href={`/?day=${day}#booking-title`}>Zur Reservierung</a>}
        </div>
      </div>
      <form action={submit} className="booking-form">
        <div className="field">
          <label htmlFor="locationId">Standort *</label>
          <select id="locationId" name="locationId" value={window.locationId} required
            onChange={(event) => changeWindow("locationId", event.target.value)} {...accessibility("locationId")}>
            {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select>
          {fieldError("locationId")}
        </div>
        {!walkIn && <div className="field">
          <label htmlFor="day">Datum *</label>
          <input id="day" name="day" type="date" required value={window.day}
            onChange={(event) => changeWindow("day", event.target.value)} {...accessibility("day")} />
          {fieldError("day")}
        </div>}
        <div className="field-pair">
          {walkIn ? <div className="field">
            <label>Ankunft</label>
            <p className="booking-time">Jetzt</p>
          </div> : <div className="field">
            <label htmlFor="start">Ankunft *</label>
            <input id="start" name="start" type="time" required value={window.start}
              onChange={(event) => changeWindow("start", event.target.value)} {...accessibility("start")} />
            {fieldError("start")}
          </div>}
          <div className="field">
            <label htmlFor="end">Ende *</label>
            <input id="end" name="end" type="time" required value={window.end}
              onChange={(event) => changeWindow("end", event.target.value)} {...accessibility("end")} />
            {fieldError("end")}
          </div>
        </div>
        <div className="field-pair">
          <div className="field">
            <label htmlFor="partySize">Personen *</label>
            <input id="partySize" name="partySize" type="number" min="1" required value={partySize}
              onChange={(event) => setPartySize(event.target.value)} {...accessibility("partySize")} />
            {fieldError("partySize")}
          </div>
          {!walkIn && <div className="field">
            <label htmlFor="source">Herkunft *</label>
            <select id="source" name="source" required value={source}
              onChange={(event) => setSource(event.target.value)} {...accessibility("source")}>
              {Object.entries(reservationSources).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            {fieldError("source")}
          </div>}
        </div>
        {walkIn && <GuestPicker guests={guests} selected={member} onSelect={selectMember} />}
        {!member && <div className="field">
          <label htmlFor="guestName">Gastname <span className="muted">(optional)</span></label>
          <input id="guestName" name="guestName" type="text" maxLength={120} value={guestName}
            onChange={(event) => setGuestName(event.target.value)} {...accessibility("guestName")} />
          {fieldError("guestName")}
        </div>}
        <fieldset className="table-picker" aria-describedby={state.errors?.tables ? "tables-error" : undefined}>
          <legend>Freie Tische *</legend>
          {!complete ? <p className="picker-note">
            {window.start && window.end && window.end <= window.start
              ? "Die Endzeit muss am selben Tag nach der Ankunft liegen."
              : walkIn ? "Gib das geplante Ende ein, um freie Tische zu sehen."
                : "Wähle Datum, Ankunft und Ende, um freie Tische zu sehen."}
          </p> : loadError ? <p className="picker-note" role="alert">
            Tische konnten nicht geladen werden.{" "}
            <button type="button" onClick={() => { setLoadError(false); setLoading(true); setReload(reload + 1); }}>
              Erneut laden
            </button>
          </p> : loading ? <p className="picker-note" role="status">Freie Tische werden geladen …</p>
            : tables.length === 0 ? <p className="picker-note">Für diese Zeit sind keine Tische frei.</p>
            : <div className="table-options">
              {tables.map((table) => (
                <label key={table.id} className="table-option">
                  <input type="checkbox" name="tableId" value={table.id} checked={selected.includes(table.id)}
                    onChange={(event) => setSelected(event.target.checked
                      ? [...selected, table.id] : selected.filter((id) => id !== table.id))} />
                  <Armchair size={16} aria-hidden="true" />
                  <span>Tisch {table.number}<small>{table.capacity} Plätze</small></span>
                </label>
              ))}
            </div>}
          {selected.length > 0 && <p className="seat-count" aria-live="polite">{seats} ausgewählte Plätze</p>}
          {fieldError("tables")}
        </fieldset>
        {state.message && <p className="field-error" role="alert">{state.message}</p>}
        <button className="primary" type="submit" disabled={pending || loading}>
          <Check size={18} aria-hidden="true" /> {pending ? "Wird gespeichert …" : walkIn ? "Walk-in speichern" : "Reservierung speichern"}
        </button>
      </form>
    </section>
  );
}
