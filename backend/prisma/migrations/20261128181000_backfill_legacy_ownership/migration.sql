-- Legacy notes, calendar events and participants were global. Keep them
-- reachable after the ownership switch: link participants to their user where
-- possible and assign the remaining legacy rows to the oldest account. This is
-- a no-op on an empty database.

UPDATE "Participant" AS p
SET "createdBy" = u."email"
FROM "User" AS u
WHERE u."participantId" = p."email"
  AND p."createdBy" IS NULL;

UPDATE "Participant"
SET "createdBy" = (
  SELECT "email" FROM "User"
  ORDER BY "createdAt" ASC, "email" ASC
  LIMIT 1
)
WHERE "createdBy" IS NULL;

UPDATE "Note"
SET "createdBy" = (
  SELECT "email" FROM "User"
  ORDER BY "createdAt" ASC, "email" ASC
  LIMIT 1
)
WHERE "createdBy" IS NULL;

UPDATE "CalendarEvent"
SET "createdBy" = (
  SELECT "email" FROM "User"
  ORDER BY "createdAt" ASC, "email" ASC
  LIMIT 1
)
WHERE "createdBy" IS NULL;
