-- CreateEnum
CREATE TYPE "public"."InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'REVOKED');

-- CreateTable
CREATE TABLE "public"."TripInvitation" (
    "id" TEXT NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "email" VARCHAR(200),
    "role" "public"."ParticipantRole" NOT NULL DEFAULT 'PARTICIPANT',
    "status" "public"."InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "invitedBy" VARCHAR(200),
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "acceptedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tripId" INTEGER NOT NULL,

    CONSTRAINT "TripInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TripInvitation_tokenHash_key" ON "public"."TripInvitation"("tokenHash");

-- CreateIndex
CREATE INDEX "TripInvitation_tripId_idx" ON "public"."TripInvitation"("tripId");

-- CreateIndex
CREATE INDEX "TripInvitation_email_idx" ON "public"."TripInvitation"("email");

-- AddForeignKey
ALTER TABLE "public"."TripInvitation" ADD CONSTRAINT "TripInvitation_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "public"."Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

