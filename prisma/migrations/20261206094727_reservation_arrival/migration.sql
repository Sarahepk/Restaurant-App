ALTER TABLE "Reservation" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'EXPECTED';
ALTER TABLE "Reservation" ADD COLUMN "releasedAt" TEXT;

-- Berlin switches at 01:00 UTC on the last Sundays in March and October.
WITH berlin_clock AS (
  SELECT strftime('%Y-%m-%dT%H:%M', 'now', CASE
    WHEN datetime('now') >= datetime('now', 'start of year', '+3 months', '-1 day', '-6 days', 'weekday 0', '+1 hour')
     AND datetime('now') <  datetime('now', 'start of year', '+10 months', '-1 day', '-6 days', 'weekday 0', '+1 hour')
    THEN '+2 hours' ELSE '+1 hour' END) AS local_time
)
UPDATE "Reservation"
SET "status" = CASE WHEN "source" = 'WALK_IN' THEN 'ARRIVED' ELSE 'HISTORICAL' END
WHERE "source" = 'WALK_IN' OR "day" || 'T' || "end" <= (SELECT local_time FROM berlin_clock);

DROP TRIGGER "ReservationTable_prevent_overlap";
CREATE TRIGGER "ReservationTable_prevent_overlap"
BEFORE INSERT ON "ReservationTable"
WHEN EXISTS (
  SELECT 1
  FROM "ReservationTable" AS assigned
  JOIN "Reservation" AS existing ON existing.id = assigned.reservationId
  JOIN "Reservation" AS incoming ON incoming.id = NEW.reservationId
  WHERE assigned.tableId = NEW.tableId
    AND existing.day = incoming.day
    AND existing.start < COALESCE(incoming.releasedAt, incoming.end)
    AND incoming.start < COALESCE(existing.releasedAt, existing.end)
)
BEGIN
  SELECT RAISE(ABORT, 'reservation_table_overlap');
END;
