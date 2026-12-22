import { selectedGuest, recordVisit } from "./guests.ts";
import { berlinBookingTime } from "./reservation-fields.ts";
import { rate } from "./loyalty.ts";
import { db } from "./db.ts";
import { menuPrice } from "./menu-fields.ts";

const positive = (n: number) => Number.isInteger(n) && n > 0 && n <= 2147483647;

export async function placeOrder(form: FormData, now = new Date()) {
  const locationId = String(form.get("site"));
  const tableId = Number(form.get("table"));
  const employeeId = Number(form.get("employee"));
  const quantities = new Map<number, number>();
  for (const [key, value] of form) {
    if (!key.startsWith("qty-") || value === "" || value === "0") continue;
    const id = Number(key.slice(4));
    const quantity = Number(value);
    if (!positive(id) || quantities.has(id) || !positive(quantity)) return "Bitte ganze, positive Mengen eingeben.";
    quantities.set(id, quantity);
  }
  if (!quantities.size) return "Bitte mindestens ein Gericht auswählen.";
  if (!positive(tableId) || !positive(employeeId)) return "Bitte Tisch und Bedienung wählen.";

  return db.$transaction(async tx => {
    if (!await tx.diningTable.findFirst({ where: { id: tableId, locationId } }) ||
        !await tx.employee.findUnique({ where: { id: employeeId } })) {
      return "Bitte Tisch, Standort und Bedienung prüfen.";
    }
    const dishes = await tx.dish.findMany({
      where: { id: { in: [...quantities.keys()] } }, include: { offerings: true },
    });
    const changed = "Die Karte hat sich geändert. Bitte die Seite neu laden und die Auswahl prüfen.";
    if (dishes.length !== quantities.size) return changed;
    const items = [];
    let total = 0;
    for (const dish of dishes) {
      const priceCents = menuPrice(dish, locationId);
      if (priceCents === null || priceCents !== Number(form.get("price-" + dish.id))) return changed;
      const quantity = quantities.get(dish.id)!;
      total += quantity * priceCents;
      if (!Number.isSafeInteger(total)) return "Die Menge ist zu groß.";
      items.push({ dishId: dish.id, name: dish.name, quantity, priceCents });
    }
    const guest = await selectedGuest(tx, form);
    if (form.get("guestId") && !guest) return "Bitte den Stammgast erneut auswählen.";
    if (guest) await recordVisit(tx, guest.id, berlinBookingTime(now).day, locationId);
    await tx.ticket.create({ data: { guestId: guest?.id, createdAt: now, tableId, employeeId, items: { create: items } } });
    return "";
  });
}

export async function advanceOrder(form: FormData) {
  const id = Number(form.get("id"));
  const action = form.get("action");
  const payment = form.get("payment");
  if (!positive(id)) return "Unbekannte Bestellung.";
  // Status und Änderung in derselben Schreiboperation prüfen, auch bei paralleler Zahlung.
  const result = action === "serve" && !payment
    ? await db.ticket.updateMany({ where: { id, status: "OPEN" }, data: { status: "SERVED" } })
    : action === "pay" && (payment === "CASH" || payment === "CARD")
    ? await db.$transaction(async tx => {
        const ticket = await tx.ticket.findUnique({ where: { id }, select: { guestId: true } });
        const visits = ticket?.guestId ? await tx.visit.count({ where: { guestId: ticket.guestId } }) : 0;
        return tx.ticket.updateMany({
          where: { id, status: "SERVED", payment: null },
          data: { status: "PAID", payment, discountPercent: rate(visits) },
        });
      })
    : action === "finish" && !payment
    ? await db.ticket.updateMany({ where: { id, status: "PAID" }, data: { status: "FINISHED" } })
    : null;
  return result?.count ? "" : "Änderung nicht möglich. Bitte Status und Zahlungsart prüfen.";
}
