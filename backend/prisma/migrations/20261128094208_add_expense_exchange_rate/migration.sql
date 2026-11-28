-- AlterTable
ALTER TABLE "public"."Expense" ADD COLUMN     "amountPLN" DECIMAL(10,2),
ADD COLUMN     "exchangeRate" DECIMAL(10,6);
