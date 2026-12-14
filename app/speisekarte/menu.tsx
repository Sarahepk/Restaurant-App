"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { categories, menuPrice, permitted, type MenuDish } from "../../lib/menu-fields";
import { Navigation } from "../navigation";
import { submitDish } from "./actions";

type Location = { id: string; name: string };
const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const amount = (price?: number | null) => price == null ? "" : (price / 100).toFixed(2).replace(".", ",");

export function Menu({ dishes, locations }: { dishes: MenuDish[]; locations: Location[] }) {
  const [site, setSite] = useState(locations[0]?.id ?? "");
  const [editing, setEditing] = useState<MenuDish | null>();
  const [saved, setSaved] = useState(false);
  const manage = !site;
  const rows = dishes.flatMap(dish => {
    const price = manage ? dish.priceCents : menuPrice(dish, site);
    return price === null ? [] : [{ dish, price }];
  });

  function edit(dish: MenuDish | null) {
    setSaved(false);
    setEditing(dish);
  }

  return <>
    <Navigation menu />
    <main className="shell workspace tabular-nums">
      <h1>Speisekarte</h1>
      {editing !== undefined ?
        <Editor dish={editing} locations={locations} close={success => {
          setEditing(undefined);
          setSaved(success);
          if (success) setSite("");
        }} /> :
        <section className="panel">
          <div className="overview-header">
            <div className="flex flex-wrap gap-2">
              {[...locations, { id: "", name: "Alle Gerichte" }].map(location =>
                <button key={location.id} aria-pressed={site === location.id}
                  className={site === location.id ? "primary" : "secondary"}
                  onClick={() => { setSite(location.id); setSaved(false); }}>{location.name}</button>)}
            </div>
            <button className="secondary flex items-center gap-2" onClick={() => edit(null)}><Plus size={17} />Gericht anlegen</button>
          </div>
          {saved && <p className="success" role="status">Gericht gespeichert.</p>}
          {manage && <p className="muted mt-4">Alle Gerichte mit Standardpreis und Verfügbarkeit</p>}
          {!rows.length && <p className="empty">{manage ? "Lege das erste Gericht an." : "Hier wird noch kein Gericht angeboten. Unter „Alle Gerichte“ kannst du die Auswahl ändern."}</p>}
          {categories.map(category => {
            const group = rows.filter(row => row.dish.category === category);
            return group.length > 0 && <section key={category} className="location">
              <h2 className="text-[var(--accent)]">{category}</h2>
              {group.map(({ dish, price }) => <div key={dish.id} className="flex items-center gap-3 py-2 hover:bg-[#f7f6ef]">
                <div className="min-w-0 flex-1 wrap-anywhere">{dish.name}
                  {manage && <p className="muted">{locations.filter(l => menuPrice(dish, l.id) !== null).map(l => l.name).join(" · ") || "Nirgends angeboten"}</p>}
                </div>
                <strong className="whitespace-nowrap">{euro.format(price / 100)}</strong>
                <button className="secondary" aria-label={dish.name + " bearbeiten"} onClick={() => edit(dish)}><Pencil size={16} /></button>
              </div>)}
            </section>;
          })}
        </section>}
    </main>
  </>;
}

function Editor({ dish, locations, close }: {
  dish: MenuDish | null; locations: Location[]; close: (success: boolean) => void;
}) {
  const [category, setCategory] = useState(dish?.category ?? "");
  const [active, setActive] = useState(dish?.offerings.map(item => item.locationId) ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const error = (key: string) => errors[key] && <span className="field-error" role="alert">{errors[key]}</span>;

  return <section className="panel max-w-2xl">
    <h2>{dish ? "Gericht bearbeiten" : "Gericht anlegen"}</h2>
    <form className="booking-form" onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      start(async () => {
        const result = await submitDish(dish?.id ?? null, form);
        if (Object.keys(result).length) setErrors(result);
        else close(true);
      });
    }}>
      <fieldset disabled={pending} className="grid gap-4 min-w-0">
        <div className="field">
          <label htmlFor="name">Name *</label>
          <input id="name" name="name" required maxLength={100} defaultValue={dish?.name} />
          {error("name")}
        </div>
        <div className="field">
          <label htmlFor="category">Kategorie *</label>
          <select id="category" name="category" required value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">Bitte auswählen</option>
            {categories.map(item => <option key={item}>{item}</option>)}
          </select>
          {error("category")}
        </div>
        <div className="field">
          <label htmlFor="price">Standardpreis in € *</label>
          <input id="price" name="price" inputMode="decimal" required defaultValue={amount(dish?.priceCents)} />
          {error("price")}
        </div>
        <div>
          <h3>Verfügbarkeit</h3>
          <p className="muted">Ohne eigenen Standortpreis gilt der Standardpreis. Abgewählte Standorte verlieren ihren eigenen Preis.</p>
          {locations.map(location => {
            const id = location.id;
            const allowed = permitted(category, id);
            const checked = allowed && active.includes(id);
            const key = "price-" + id;
            return <div key={id} className="mt-3 rounded-xl bg-[#f5f4ec] p-4">
              <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" className="size-5 accent-[var(--accent)]" name="location" value={id}
                  disabled={!allowed} checked={checked} onChange={() => setActive(checked ? active.filter(item => item !== id) : [...active, id])} />
                {location.name}
              </label>
              {!allowed && <p className="muted">In Spandau sind keine Grillgerichte möglich.</p>}
              <div hidden={!checked}>
                <div className="field mt-2">
                  <label htmlFor={key}>Standortpreis {location.name} in €</label>
                  <input id={key} name={key} disabled={!checked} inputMode="decimal" placeholder="Standardpreis"
                    defaultValue={amount(dish?.offerings.find(item => item.locationId === id)?.priceCents)} />
                  {error(key)}
                </div>
              </div>
            </div>;
          })}
          {error("location")}
        </div>
        {error("form")}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="secondary" onClick={() => close(false)}>Abbrechen</button>
          <button className="primary" disabled={pending}>{pending ? "Speichert …" : "Speichern"}</button>
        </div>
      </fieldset>
    </form>
  </section>;
}
