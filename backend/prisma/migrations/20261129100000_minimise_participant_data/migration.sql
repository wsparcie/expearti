ALTER TABLE "public"."User" DROP CONSTRAINT "User_participantId_fkey";
DROP INDEX "public"."User_participantId_idx";
ALTER TABLE "public"."User" ADD COLUMN "participantRefId" INTEGER;

UPDATE "public"."User" u
SET "participantRefId" = p."id"
FROM "public"."Participant" p
WHERE p."email" = u."email";

UPDATE "public"."User" u
SET "participantRefId" = p."id"
FROM "public"."Participant" p
WHERE u."participantId" IS NOT NULL AND p."email" = u."participantId";

ALTER TABLE "public"."User" DROP COLUMN "participantId";
ALTER TABLE "public"."User" RENAME COLUMN "participantRefId" TO "participantId";
CREATE INDEX "User_participantId_idx" ON "public"."User"("participantId");
ALTER TABLE "public"."User" ADD CONSTRAINT "User_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "public"."Participant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP INDEX "public"."Participant_email_key";
ALTER TABLE "public"."Participant" DROP COLUMN "surname",
DROP COLUMN "email",
DROP COLUMN "phone",
DROP COLUMN "sex";
DROP TYPE "public"."ParticipantSex";

DROP INDEX IF EXISTS "public"."TripInvitation_email_idx";
ALTER TABLE "public"."TripInvitation" DROP COLUMN "email";
