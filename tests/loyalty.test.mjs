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
const { createWalkIn } = await import("../lib/reservations.ts");
const { placeOrder, advanceOrder } = await import("../lib/orders.ts");
const { billAmounts, matches } = await import("../lib/loyalty.ts");
const sites = ["kreuzberg", "spandau"];
const dish = await db.dish.create({ data: {
  name: "Testpizza", category: "Pizza", priceCents: 1010,
  offerings: { create: sites.map(locationId => ({ locationId })) },
} });
const member = () => db.guest.create({ data: { name: "Testgast" } });
const count = guestId => db.visit.count({ where: { guestId } });
function fields(values) {
  const form = new FormData();
  for (const [k,v] of Object.entries(values)) form.set(k, String(v));
  return form;
}
async function order(guestId, now, site = sites[0]) {
  const table = await db.diningTable.findFirstOrThrow({ where: { locationId: site } });
  const result = await placeOrder(fields({
    guestId, site, table: table.id, employee: 1, ["qty-" + dish.id]: 1,
    ["price-" + dish.id]: 1010, discountPercent: 99,
  }), new Date(now));
  assert.equal(result, "");
  return db.ticket.findFirstOrThrow({ orderBy: { id: "desc" } });
}
const receipt = id => db.ticket.findUniqueOrThrow({ where: { id }, include: { items: true } });
async function pay(id) {
  assert.equal(await advanceOrder(fields({ id, action: "serve" })), "");
  assert.equal(await advanceOrder(fields({ id, action: "pay", payment: "CARD", discountPercent: 99 })), "");
  return receipt(id);
}

test("BR-01: beide Standorte zählen ab Besuch zehn dauerhaft, bezahlte Rechnungen bleiben gleich", async () => {
  const { id } = await member();
  let ninth;
  for (let day = 1; day <= 9; day++) {
    ninth = await order(id, Date.UTC(2026, 5, day, 16), sites[day % 2]);
  }
  assert.equal((await pay(ninth.id)).discountPercent, 0);
  const tenth = await pay((await order(id, Date.UTC(2026, 5, 10, 16))).id);
  assert.equal(await count(id), 10);
  assert.equal(tenth.discountPercent, 15);
  assert.deepEqual(billAmounts(tenth.items, tenth.discountPercent), { subtotal: 1010, discount: 152, total: 858 });
  assert.equal((await pay((await order(id, Date.UTC(2026, 5, 11, 16), sites[1])).id)).discountPercent, 15);
  assert.equal((await receipt(ninth.id)).discountPercent, 0);
});

test("BR-02: Walk-in, weitere Tische und beide Standorte zählen einmal pro Berliner Tag", async () => {
  const { id } = await member();
  const walk = fields({ guestId: id, locationId: sites[0], tableId: 2, end: "21:00", partySize: 1 });
  assert.ok((await createWalkIn(walk, new Date("2026-07-01T15:00Z"))).id);
  assert.equal(await count(id), 1);
  await order(id, "2026-07-01T18:00Z");
  await order(id, "2026-07-01T21:59Z", sites[1]);
  assert.equal(await count(id), 1);
  await order(id, "2026-07-01T22:00Z");
  assert.equal(await count(id), 2);
  const other = await member();
  await order(other.id, "2026-07-01T22:05Z");
  assert.equal(await count(other.id), 1);
});

test("BR-02: Freitext und anonyme Bestellung zählen nicht, auch bei Namensgleichheit", async () => {
  const before = await db.visit.count();
  const walk = fields({ guestName: "Testgast", locationId: sites[0], tableId: 1, end: "21:00", partySize: 1 });
  assert.ok((await createWalkIn(walk, new Date("2026-07-03T15:00Z"))).id);
  const anonymous = await pay((await order("", "2026-07-03T16:00Z")).id);
  assert.equal(anonymous.discountPercent, 0);
  assert.equal(await db.visit.count(), before);
});

test("Stammgastsuche nach Name und formatierter Telefonnummer", () => {
  const guest = { name: "Testgast", phone: "000 123-456" };
  assert.ok(matches(guest, "GAST"));
  assert.ok(matches(guest, "123456"));
  assert.equal(matches(guest, "987"), false);
});
