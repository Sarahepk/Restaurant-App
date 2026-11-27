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
const { availableTables, createReservation } = await import("../lib/reservations.ts");

function booking(changes = {}, tables = [1]) {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    locationId: "kreuzberg", day: "2026-12-10", start: "18:00", end: "20:00",
    partySize: "2", source: "PHONE", ...changes,
  })) form.set(key, value);
  for (const id of tables) form.append("tableId", id);
  return form;
}

test("speichert Google-Herkunft und mehrere passende Tische ohne Gastnamen", async () => {
  const result = await createReservation(booking({ source: "GOOGLE", partySize: "6" }, [1, 3]));
  const saved = await db.reservation.findUniqueOrThrow({ where: { id: result.id }, include: { tables: true } });
  assert.equal(saved.guestName, null);
  assert.equal(saved.source, "GOOGLE");
  assert.deepEqual(saved.tables.map((table) => table.tableId).sort(), [1, 3]);
});

test("blendet belegte Tische aus, weist Überschneidungen ab und erlaubt Anschlussbuchungen", async () => {
  const day = "2026-12-11";
  assert.ok((await createReservation(booking({ day }))).id);
  const free = await availableTables({ locationId: "kreuzberg", day, start: "19:00", end: "21:00" });
  assert.ok(!free.some((table) => table.id === 1));
  assert.ok((await createReservation(booking({ day, start: "19:00", end: "21:00" }))).errors.tables);
  assert.ok((await createReservation(booking({ day, start: "20:00", end: "21:00" }))).id);
});

test("weist fremde Tische, zu wenige Plätze und ungültige Zeiten ab", async () => {
  assert.match((await createReservation(booking({}, [1, 6]))).errors.tables, /Standort/);
  assert.match((await createReservation(booking({ partySize: "5" }, [1, 2]))).errors.tables, /wenige Plätze/);
  assert.ok((await createReservation(booking({ start: "22:00", end: "01:00" }))).errors.end);
  assert.ok((await createReservation(booking({ day: "2026-02-30" }))).errors.day);
});

test("lässt bei gleichzeitigen Buchungen nur eine Tischzuweisung zu", async () => {
  const day = "2026-12-12";
  const results = await Promise.all([
    createReservation(booking({ day }, [1, 2])),
    createReservation(booking({ day }, [1, 3])),
  ]);
  assert.equal(results.filter((result) => result.id).length, 1);
  assert.match(results.find((result) => result.errors).errors.tables, /belegt/);
  assert.equal(await db.reservation.count({ where: { day } }), 1);
});

test("SQLite blockiert Zeitüberschneidungen auch bei direkter Tischzuweisung", async () => {
  const day = "2026-12-13";
  assert.ok((await createReservation(booking({ day }))).id);
  await assert.rejects(db.reservation.create({
    data: {
      day, start: "19:00", end: "19:30", partySize: 2, source: "PHONE", locationId: "kreuzberg",
      tables: { create: [{ tableId: 2 }, { tableId: 1 }] },
    },
  }), { code: "P2003" });
  assert.equal(await db.reservation.count({ where: { day } }), 1);
});
