import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { after, test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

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
const { availableTables, createReservation, createWalkIn } = await import("../lib/reservations.ts");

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

test("speichert anonyme Walk-ins mit mehreren Tischen zur aktuellen Berliner Ortszeit", async () => {
  const now = new Date("2026-12-13T23:15:00Z");
  const result = await createWalkIn(booking({ partySize: "6", end: "02:00" }, [1, 3]), now);
  const saved = await db.reservation.findUniqueOrThrow({
    where: { id: result.id }, include: { tables: true },
  });
  assert.equal(saved.source, "WALK_IN");
  assert.equal(saved.guestName, null);
  assert.equal(saved.day, "2026-12-14");
  assert.equal(saved.start, "00:15");
  assert.deepEqual(saved.tables.map((table) => table.tableId).sort(), [1, 3]);
});

test("Walk-ins dürfen laufende und spätere Reservierungen nicht überschneiden", async () => {
  const day = "2026-12-15";
  const now = new Date(day + "T18:00:00Z");
  assert.ok((await createReservation(booking({ day }))).id);
  assert.ok((await createReservation(booking({ day, start: "20:00", end: "22:00" }, [2]))).id);
  assert.match((await createWalkIn(booking({ end: "21:00" }), now)).errors.tables, /belegt/);
  assert.match((await createWalkIn(booking({ end: "21:00" }, [2]), now)).errors.tables, /belegt/);
  assert.ok((await createWalkIn(booking({ end: "20:00" }, [2]), now)).id);
});

test("bei gleichzeitiger Reservierung und Walk-in erhält nur eine Gruppe den Tisch", async () => {
  const day = "2026-12-16";
  const now = new Date(day + "T17:00:00Z");
  const results = await Promise.all([
    createReservation(booking({ day })),
    createWalkIn(booking(), now),
  ]);
  assert.equal(results.filter((result) => result.id).length, 1);
  assert.match(results.find((result) => result.errors).errors.tables, /belegt/);
});

// Render the actual Next page in Node without opening a listening port.
const jsxLoader = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/navigation") return nextResolve("next/navigation.js", context);
    if (specifier.startsWith(".") && context.parentURL && !/\.[cm]?[jt]sx?$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        const candidate = new URL(specifier + extension, context.parentURL);
        if (existsSync(candidate)) return nextResolve(candidate.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (!url.endsWith(".tsx")) return nextLoad(url, context);
    const source = ts.transpileModule(ts.sys.readFile(fileURLToPath(url)), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext },
    }).outputText;
    return { format: "module", source, shortCircuit: true };
  },
});
const { default: Home } = await import("../app/page.tsx");
jsxLoader.deregister();

test("F-02: Ein abgelehnter Walk-in belegt keinen weiteren Tisch", async () => {
  const day = "2026-12-17";
  const now = new Date(day + "T18:00:00Z");
  assert.ok((await createReservation(booking({ day }))).id);
  const rejected = await createWalkIn(booking({ partySize: "4", end: "21:00" }, [2, 1]), now);
  assert.match(rejected.errors.tables, /belegt/);
  const free = await availableTables({ locationId: "kreuzberg", day, start: "19:00", end: "21:00" });
  assert.ok(free.some((table) => table.id === 2));
  assert.equal(await db.reservation.count({ where: { day } }), 1);
});

test("F-03 bis F-05: Tagesansicht zeigt Walk-in, Standortbelegung und alle Herkunftsangaben", async (t) => {
  const day = "2026-12-18";
  const now = new Date(day + "T18:00:00Z");
  t.mock.timers.enable({ apis: ["Date"], now });

  assert.ok((await createReservation(booking({ day, source: "PHONE", end: "19:00" }, [2]))).id);
  assert.ok((await createReservation(booking({
    day, source: "GOOGLE", start: "20:00", end: "21:00", locationId: "spandau",
  }, [6]))).id);

  const searchParams = Promise.resolve({ day, walkIn: "kreuzberg" });
  const before = renderToStaticMarkup(await Home({ searchParams }));
  assert.match(before, /18 freie Plätze/);
  assert.match(before, /16 freie Plätze/);
  assert.match(before, /<h2 id="booking-title">Walk-in erfassen<\/h2>/);
  assert.match(before, /<option value="kreuzberg" selected="">Kreuzberg<\/option>/);

  const saved = await createWalkIn(booking({ partySize: "6", end: "20:00" }, [1, 3]));
  assert.ok(saved.id);
  const after = renderToStaticMarkup(await Home({ searchParams: Promise.resolve({ day, saved: String(saved.id) }) }));

  assert.match(after, /Der Walk-in wurde gespeichert/);
  const kreuzberg = after.match(/aria-labelledby="kreuzberg-occupancy-title"[\s\S]*?<\/section>/)?.[0];
  const spandau = after.match(/aria-labelledby="spandau-occupancy-title"[\s\S]*?<\/section>/)?.[0];
  assert.ok(kreuzberg && spandau);
  assert.match(kreuzberg, /12 freie Plätze/);
  assert.deepEqual([...kreuzberg.matchAll(/Tisch (\d+)<small>[^<]+<\/small><\/span><span class="source" data-occupied="true">Belegt/g)]
    .map((match) => match[1]), ["01", "03"]);
  assert.match(spandau, /16 freie Plätze/);
  assert.doesNotMatch(spandau, /data-occupied="true"/);
  assert.match(after, /data-source="PHONE">Telefon<\//);
  assert.match(after, /data-source="GOOGLE">Google<\//);
  assert.match(after, /data-source="WALK_IN">Walk-in<\//);
});

test("F-03: Standortübersichten sind für schmale Ansichten einspaltig gestaltet", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /@media\s*\(max-width:\s*600px\)\s*\{\s*\.occupancy-locations\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});
