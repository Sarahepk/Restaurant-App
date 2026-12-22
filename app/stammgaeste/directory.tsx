"use client";

import { useActionState, useState } from "react";
import { CreditCard, UserPlus } from "lucide-react";
import { matches, rate, type Member } from "../../lib/loyalty";
import { register } from "./actions";

type Profile = Member & { visits: { day: string; location: { name: string } }[] };

export function Directory({ guests }: { guests: Profile[] }) {
  const [query, search] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [state, action, pending] = useActionState<{ error?: string; id?: number }, FormData>(async (previous: { error?: string; id?: number }, form: FormData) => {
    const result = await register(previous, form);
    if (result.id) { setName(""); setPhone(""); search(""); }
    return result;
  }, {});
  const results = guests.filter(g => matches(g, query));
  return <main className="shell workspace tabular-nums">
    <h1>Stammgäste</h1>
    <div className="workspace-grid">
      <section className="panel">
        <h2 className="section-heading"><CreditCard size={21} /> Bella-Card</h2>
        <p className="muted mt-2">Ab dem zehnten Besuch dauerhaft 15 % Rabatt in beiden Restaurants. Pro Tag zählt ein Besuch.</p>
        <label className="field mt-5">Name oder Telefonnummer
          <input type="search" value={query} onChange={e => search(e.target.value)} placeholder="Stammgäste suchen" />
        </label>
        {!results.length && <p className="empty">{guests.length ? "Keine passenden Gäste gefunden." : "Noch keine Stammgäste eingetragen."}</p>}
        {results.map(g => <article className="location" key={g.id}>
          <div className="overview-header">
            <h3 className="wrap-anywhere">{g.name} · #{g.id}</h3>
            <span className="source">{rate(g.visits.length) ? "Bella-Card aktiv · 15 %" : g.visits.length + " von 10 Besuchen"}</span>
          </div>
          <p className="muted wrap-anywhere">{g.phone || "Keine Telefonnummer"}</p>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer">Besuche ({g.visits.length})</summary>
            {!g.visits.length && <p className="empty">Noch kein Besuch erfasst.</p>}
            {g.visits.map(v => <p className="mt-2" key={v.day}>{v.day.split("-").reverse().join(".")} · {v.location.name}</p>)}
          </details>
        </article>)}
      </section>
      <section className="panel">
        <h2 className="section-heading"><UserPlus size={21} /> Gast anlegen</h2>
        <form action={action} className="booking-form">
          <label className="field">Name *<input name="name" required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
          <label className="field">Telefonnummer (optional)<input type="tel" name="phone" maxLength={32} value={phone} onChange={e => setPhone(e.target.value)} /></label>
          {state.error && <p className="field-error" role="alert">{state.error}</p>}
          {state.id && <p role="status">Gast #{state.id} wurde angelegt.</p>}
          <button className="primary" disabled={pending}>Gast speichern</button>
        </form>
      </section>
    </div>
  </main>;
}
