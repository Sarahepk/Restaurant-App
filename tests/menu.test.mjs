import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { after, test } from "node:test";
const directory = await mkdtemp(join(tmpdir(), "bella-vista-test-"));
let db;
after(async () => {
  try {
    await db?.$disconnect();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

process.env.DATABASE_URL = "file:" + join(directory, "test.db");
execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"]);
({ db } = await import("../lib/db.ts"));
const { saveDish } = await import("../lib/menu.ts");
const { menuPrice } = await import("../lib/menu-fields.ts");

function form(changes = {}, sites = ["kreuzberg", "spandau"]) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    name: "Pizza", category: "Pizza", price: "12,50", ...changes,
  })) data.set(key, value);
  for (const site of sites) data.append("location", site);
  return data;
}

const load = name => db.dish.findFirstOrThrow({ where: { name }, include: { offerings: true } });

test("BR-03: Standortpreis überschreibt den Standard bis zum Entfernen", async () => {
  assert.deepEqual(await saveDish(null, form({ "price-spandau": "13.25" })), {});
  const dish = await load("Pizza");
  assert.equal(menuPrice(dish, "kreuzberg"), 1250);
  assert.equal(menuPrice(dish, "spandau"), 1325);
  assert.deepEqual(await saveDish(dish.id, form({ price: "14", "price-spandau": "" })), {});
  assert.equal(menuPrice(await load("Pizza"), "spandau"), 1400);
  await saveDish(dish.id, form({}, []));
  assert.equal(menuPrice(await load("Pizza"), "kreuzberg"), null);
});

test("BR-03: Grillgerichte sind auch beim Kategoriewechsel in Spandau gesperrt", async () => {
  const grill = { name: "Gemüse", category: "Grillgerichte" };
  assert.ok((await saveDish(null, form(grill))).location);
  assert.equal(await db.dish.count({ where: { name: grill.name } }), 0);
  assert.deepEqual(await saveDish(null, form({ name: grill.name })), {});
  const dish = await load(grill.name);
  assert.ok((await saveDish(dish.id, form(grill))).location);
  assert.deepEqual(await load(grill.name), dish);
  assert.equal(menuPrice({ ...dish, ...grill }, "spandau"), null);
  assert.deepEqual(await saveDish(dish.id, form(grill, ["kreuzberg"])), {});
  const updated = await load(grill.name);
  assert.deepEqual(updated.offerings.map(item => item.locationId), ["kreuzberg"]);
  assert.equal(menuPrice(updated, "kreuzberg"), 1250);
  assert.equal(menuPrice(updated, "spandau"), null);
});

test("Fehlerhafte Preise, Kategorien, Namen und Standorte werden abgewiesen", async () => {
  for (const [key, value] of Object.entries({
    price: "-1", "price-spandau": "1,234", "price-kreuzberg": "0", category: "grill", name: " ",
  })) assert.ok((await saveDish(null, form({ [key]: value })))[key]);
  assert.ok((await saveDish(null, form({}, ["unbekannt"]))).location);
});

test("BR-03: Ein Standortpreis allein macht ein Gericht nicht verfügbar", async () => {
  const name = "Margherita";
  for (const [active, inactive] of [["spandau", "kreuzberg"], ["kreuzberg", "spandau"]]) {
    const data = form({ name: name + active, ["price-" + inactive]: "10" }, [active]);
    assert.deepEqual(await saveDish(null, data), {});
    const dish = await load(name + active);
    assert.equal(menuPrice(dish, active), 1250);
    assert.equal(menuPrice(dish, inactive), null);
    assert.equal(menuPrice(dish, "unbekannt"), null);
  }
});

test("BR-03: Beide Standortpreise sind unabhängig vom Standardpreis und voneinander", async () => {
  const data = { name: "Funghi", "price-kreuzberg": "11,90", "price-spandau": "13,80" };
  assert.deepEqual(await saveDish(null, form(data)), {});
  const dish = await load(data.name);
  assert.equal(menuPrice(dish, "kreuzberg"), 1190);
  assert.equal(menuPrice(dish, "spandau"), 1380);

  assert.deepEqual(await saveDish(dish.id, form({ ...data, price: "14,20", "price-kreuzberg": "" })), {});
  const updated = await load(data.name);
  assert.equal(menuPrice(updated, "kreuzberg"), 1420);
  assert.equal(menuPrice(updated, "spandau"), 1380);
});

test("BR-03: Nach Deaktivierung und erneuter Freigabe gilt ohne neuen Standortpreis der Standard", async () => {
  const data = { name: "Napoli", "price-kreuzberg": "9,99" };
  assert.deepEqual(await saveDish(null, form(data)), {});
  const dish = await load(data.name);
  assert.equal(menuPrice(dish, "kreuzberg"), 999);
  assert.deepEqual(await saveDish(dish.id, form(data, ["spandau"])), {});
  const restricted = await load(data.name);
  assert.equal(menuPrice(restricted, "kreuzberg"), null);
  assert.equal(menuPrice(restricted, "spandau"), 1250);
  assert.deepEqual(await saveDish(dish.id, form({ name: data.name })), {});
  assert.equal(menuPrice(await load(data.name), "kreuzberg"), 1250);
});

const { placeOrder, advanceOrder } = await import("../lib/orders.ts");

test("F-005 BR-03: Standort, Preis, Menge und vollständige Verfügbarkeit beim Speichern prüfen", async () => {
  const table = await db.diningTable.findFirstOrThrow({ where: { locationId: "spandau" } });
  await saveDish(null, form({ name: "Ravioli", "price-spandau": "15" }));
  await saveDish(null, form({ name: "Wasser", price: "3" }));
  const main = await load("Ravioli");
  const drink = await load("Wasser");
  const order = new FormData();
  const set = (key, value) => order.set(key, String(value));
  set("employee", 1);
  set("table", table.id);
  set("site", "kreuzberg");
  set("qty-" + main.id, 2);
  set("price-" + main.id, 1250);
  assert.ok(await placeOrder(order));
  set("site", "spandau");
  assert.ok(await placeOrder(order));
  set("price-" + main.id, 1500);
  set("qty-" + drink.id, 1.5);
  set("price-" + drink.id, 300);
  assert.ok(await placeOrder(order));
  set("qty-" + drink.id, 1);
  await saveDish(drink.id, form({ name: "Wasser", price: "3" }, ["kreuzberg"]));
  assert.ok(await placeOrder(order));
  assert.equal(await db.ticket.count(), 0);
  await saveDish(drink.id, form({ name: "Wasser", price: "3" }));
  assert.equal(await placeOrder(order), "");
  assert.equal(await placeOrder(order), "");
  assert.equal(await db.ticket.count(), 2);

  await saveDish(main.id, form({ name: "Ravioli", price: "20" }, []));
  const change = (action, payment) => {
    const data = new FormData();
    data.set("id", "1");
    data.set("action", action);
    if (payment) data.set("payment", payment);
    return advanceOrder(data);
  };
  assert.ok(await change("pay", "CARD"));
  assert.equal(await change("serve"), "");
  assert.ok(await change("finish"));
  assert.ok(await change("pay"));
  assert.ok(await change("pay", "OTHER"));
  assert.equal(await change("pay", "CARD"), "");
  assert.ok(await change("pay", "CASH"));
  assert.equal(await change("finish"), "");
  assert.ok(await change("serve"));
  const ticket = await db.ticket.findUniqueOrThrow({ where: { id: 1 }, include: { items: true } });
  assert.equal(ticket.status, "FINISHED");
  assert.equal(ticket.payment, "CARD");
  assert.equal(ticket.items.reduce((sum, i) => sum + i.quantity * i.priceCents, 0), 3300);
});
