-- CreateTable
CREATE TABLE "Location" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "DiningTable" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "locationId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    CONSTRAINT "DiningTable_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Reservation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "locationId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,
    "partySize" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "guestName" TEXT,
    CONSTRAINT "Reservation_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReservationTable" (
    "reservationId" INTEGER NOT NULL,
    "tableId" INTEGER NOT NULL,

    PRIMARY KEY ("reservationId", "tableId"),
    CONSTRAINT "ReservationTable_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ReservationTable_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "DiningTable" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "DiningTable_locationId_number_key" ON "DiningTable"("locationId", "number");

-- CreateIndex
CREATE INDEX "Reservation_day_locationId_start_idx" ON "Reservation"("day", "locationId", "start");

-- CreateIndex
CREATE INDEX "ReservationTable_tableId_idx" ON "ReservationTable"("tableId");

-- Guard the overlap invariant when the assignment is written.
CREATE TRIGGER "ReservationTable_prevent_overlap"
BEFORE INSERT ON "ReservationTable"
WHEN EXISTS (
  SELECT 1
  FROM "ReservationTable" AS assigned
  JOIN "Reservation" AS existing ON existing.id = assigned.reservationId
  JOIN "Reservation" AS incoming ON incoming.id = NEW.reservationId
  WHERE assigned.tableId = NEW.tableId
    AND existing.day = incoming.day
    AND existing.start < incoming.end
    AND incoming.start < existing.end
)
BEGIN
  SELECT RAISE(ABORT, 'reservation_table_overlap');
END;

-- Known locations and provisional tables for the local installation.
INSERT INTO "Location" ("id", "name") VALUES
  ('kreuzberg', 'Kreuzberg'),
  ('spandau', 'Spandau');

INSERT INTO "DiningTable" ("locationId", "number", "capacity") VALUES
  ('kreuzberg', '01', 2), ('kreuzberg', '02', 2), ('kreuzberg', '03', 4),
  ('kreuzberg', '04', 4), ('kreuzberg', '05', 6),
  ('spandau', '01', 2), ('spandau', '02', 4), ('spandau', '03', 4),
  ('spandau', '04', 6);
