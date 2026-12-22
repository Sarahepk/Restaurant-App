"use client";

import { useActionState, useState } from "react";
import type { Location, Employee, DiningTable, Ticket, TicketItem } from "../../generated/prisma/client";
import { menuPrice, type MenuDish } from "../../lib/menu-fields";
import { GuestPicker } from "../guest-picker";
import { billAmounts, rate, type Member } from "../../lib/loyalty";
import { submitOrder } from "./actions";

type Site = Location & { tables: DiningTable[] };
type Receipt = Ticket & { guest: Member | null; table: DiningTable; items: TicketItem[]; employee: Employee };
const labels = { OPEN: "Offen", SERVED: "Serviert", PAID: "Bezahlt", FINISHED: "Fertig · Archiv" };
const euro = (cents: number) => (cents / 100).toLocaleString("de-DE", { style: "currency", currency: "EUR" });

function Bill({ ticket, location }: { ticket: Receipt; location: string }) {
  const [error, action, pending] = useActionState(submitOrder, "");
  const { status, items, payment } = ticket;
  const percent = payment ? ticket.discountPercent : rate(ticket.guest?._count.visits ?? 0);
  const { subtotal, discount, total } = billAmounts(items, percent);
  return <article className="location grid gap-3">
    <div className="overview-header">
      <h3>{location} · Tisch {ticket.table.number}</h3>
      <span className="source" data-source={status === "OPEN" ? "GOOGLE" : status}>{labels[status]}</span>
    </div>
    <p className="muted">#{ticket.id} · {ticket.employee.name} · {ticket.createdAt.toLocaleString("de-DE", {
      timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short",
    })}</p>
    {ticket.guest && <p className="wrap-anywhere">{ticket.guest.name} · #{ticket.guest.id}</p>}
    {items.map(i => <div className="flex justify-between gap-3 text-sm" key={i.dishId}>
      <span className="wrap-anywhere">{i.quantity} × {i.name} à {euro(i.priceCents)}</span>
      <span>{euro(i.quantity * i.priceCents)}</span>
    </div>)}
    {ticket.guest && <div className="text-right text-sm">
      <p>Zwischensumme · {euro(subtotal)}</p>
      <p>Bella-Card ({percent} %) · −{euro(discount)}</p>
    </div>}
    <strong className="text-right">{payment ? payment === "CARD" ? "Karte" : "Bar" : "Gesamt"} · {euro(total)}</strong>
    {status !== "FINISHED" && <form action={action} className="flex flex-wrap justify-end gap-2">
      <input type="hidden" name="id" value={ticket.id} />
      <input type="hidden" name="action" value={status === "OPEN" ? "serve" : status === "SERVED" ? "pay" : "finish"} />
      {status === "SERVED" ? <>
        <button disabled={pending} className="secondary" name="payment" value="CASH">Bar bezahlt</button>
        <button disabled={pending} className="primary" name="payment" value="CARD">Mit Karte bezahlt</button>
      </> : <button disabled={pending} className="primary">{status === "OPEN" ? "Als serviert markieren" : "Abschließen & archivieren"}</button>}
    </form>}
    {error && <p role="alert" className="field-error">{error}</p>}
  </article>;
}

export function Orders({ sites, employees, dishes, tickets, guests }: {
  guests: Member[];
  sites: Site[]; employees: Employee[]; dishes: MenuDish[]; tickets: Receipt[];
}) {
  const [siteId, setSite] = useState(sites[0].id);
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState("");
  const [member, selectMember] = useState<Member | null>(null);
  const [qty, setQty] = useState<Record<number, string>>({});
  const [table, setTable] = useState("");
  const [employee, setEmployee] = useState("");
  const [error, action, pending] = useActionState(async (previous: string, form: FormData) => {
    const message = await submitOrder(previous, form);
    if (!message) {
      selectMember(null);
      setQty({});
      setTable("");
      setFilter(siteId);
      setStatus("");
    }
    return message;
  }, "");
  const site = sites.find(s => s.id === siteId)!;
  const menu = dishes.flatMap(d => {
    const price = menuPrice(d, siteId);
    return price === null ? [] : [{ ...d, price }];
  });
  const shown = tickets.filter(t => (!filter || t.table.locationId === filter) &&
    (status ? t.status === status : t.status !== "FINISHED"));
  const options = sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>);
  return <main className="shell workspace tabular-nums">
    <h1>Bestellungen</h1>
    <div className="workspace-grid">
      <section className="panel">
        <h2>Neue Bestellung</h2>
        <form action={action}>
          <fieldset disabled={pending} className="booking-form min-w-0">
            <label className="field">Standort *
              <select name="site" value={siteId} onChange={e => { setSite(e.target.value); setTable(""); setQty({}); }}>{options}</select>
            </label>
            <div className="field-pair">
              <label className="field">Tisch *
                <select required name="table" value={table} onChange={e => setTable(e.target.value)}>
                  <option value="">Auswählen</option>
                  {site.tables.map(t => <option key={t.id} value={t.id}>{t.number}</option>)}
                </select>
              </label>
              <label className="field">Bedienung *
                <select required name="employee" value={employee} onChange={e => setEmployee(e.target.value)}>
                  <option value="">Auswählen</option>
                  {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </label>
            </div>
            <GuestPicker guests={guests} selected={member} onSelect={selectMember} />
            <div className="flex justify-between muted"><span>Gericht · Einzelpreis</span>Menge</div>
            {menu.map(d => <label key={d.id} className="grid grid-cols-[1fr_5rem] items-center gap-3">
              <span className="wrap-anywhere">{d.name}<small className="block muted">{euro(d.price)}</small></span>
              <input type="hidden" name={"price-" + d.id} value={d.price} />
              <input type="number" min="0" placeholder="0" name={"qty-" + d.id} value={qty[d.id] ?? ""}
                onChange={e => setQty({ ...qty, [d.id]: e.target.value })} />
            </label>)}
            {!menu.length && <p className="empty">Für diesen Standort gibt es noch keine Gerichte. <a className="underline" href="/speisekarte">Speisekarte pflegen</a></p>}
            {error && <p className="field-error" role="alert">{error}</p>}
            <strong className="text-right">Zwischensumme · {euro(menu.reduce((sum, d) => sum + d.price * Number(qty[d.id] || 0), 0))}</strong>
            <button disabled={!menu.length || pending} className="primary">{pending ? "Wird gespeichert …" : "Bestellung speichern"}</button>
          </fieldset>
        </form>
      </section>
      <section className="panel">
        <h2>Übersicht</h2>
        <div className="field-pair mt-4">
          <label className="field">Standort<select value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">Alle</option>{options}
          </select></label>
          <label className="field">Status<select value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">Aktiv</option>
            {Object.entries(labels).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select></label>
        </div>
        {!shown.length && <p className="empty">Keine Bestellungen für diese Auswahl.</p>}
        {shown.map(t => <Bill key={t.id} ticket={t} location={sites.find(s => s.id === t.table.locationId)!.name} />)}
      </section>
    </div>
  </main>;
}
