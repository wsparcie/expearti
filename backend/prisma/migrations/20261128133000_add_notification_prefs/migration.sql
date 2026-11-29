-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "notifyInvitations" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifyNewExpenses" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifySettlement" BOOLEAN NOT NULL DEFAULT true;

