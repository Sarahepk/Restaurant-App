"use client";

import { useState } from "react";
import { matches, rate, type Member } from "../lib/loyalty";

export function GuestPicker({ guests, selected, onSelect }: {
  guests: Member[]; selected: Member | null; onSelect: (member: Member | null) => void;
}) {
  const [query, search] = useState("");
  const results = guests.filter(g => matches(g, query));
  return <div className="field">
    <input type="hidden" name="guestId" value={selected?.id ?? ""} />
    {selected ? <div className="empty">
      <strong className="wrap-anywhere">{selected.name} · #{selected.id}</strong>
      <p>{selected._count.visits} Besuche {rate(selected._count.visits) ? "· Bella-Card aktiv" : ""}</p>
      <button type="button" className="underline" onClick={() => onSelect(null)}>Zuordnung entfernen</button>
    </div> : <>
      <label>Stammgast (optional)
        <input type="search" placeholder="Name oder Telefonnummer" value={query} onChange={e => search(e.target.value)} />
      </label>
      {query.trim() && <div className="grid gap-1 max-h-48 overflow-auto">
        {results.map(g => <button type="button" className="secondary text-left wrap-anywhere" key={g.id}
          onClick={() => { onSelect(g); search(""); }}>{g.name} · #{g.id} · {g.phone || "Ohne Telefon"}</button>)}
        {!results.length && <p className="muted">Kein Treffer. <a className="underline" href="/stammgaeste" target="_blank" rel="noopener">Gast anlegen</a> und Seite neu laden.</p>}
      </div>}
      <p className="muted">Nur eine Auswahl aus der Trefferliste zählt als Besuch.</p>
    </>}
  </div>;
}
