-- Track who created participants, notes and calendar events, and optionally
-- bind notes/events to a trip so they can be shared with the trip's members.

ALTER TABLE "Participant" ADD COLUMN "createdBy" VARCHAR(200);
CREATE INDEX "Participant_createdBy_idx" ON "Participant"("createdBy");

ALTER TABLE "Note"
  ADD COLUMN "createdBy" VARCHAR(200),
  ADD COLUMN "tripId" INTEGER;
CREATE INDEX "Note_createdBy_idx" ON "Note"("createdBy");
CREATE INDEX "Note_tripId_idx" ON "Note"("tripId");
ALTER TABLE "Note"
  ADD CONSTRAINT "Note_tripId_fkey"
  FOREIGN KEY ("tripId") REFERENCES "Trip"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CalendarEvent"
  ADD COLUMN "createdBy" VARCHAR(200),
  ADD COLUMN "tripId" INTEGER;
CREATE INDEX "CalendarEvent_createdBy_idx" ON "CalendarEvent"("createdBy");
CREATE INDEX "CalendarEvent_tripId_idx" ON "CalendarEvent"("tripId");
ALTER TABLE "CalendarEvent"
  ADD CONSTRAINT "CalendarEvent_tripId_fkey"
  FOREIGN KEY ("tripId") REFERENCES "Trip"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
