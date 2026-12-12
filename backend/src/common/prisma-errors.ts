import { Prisma } from "@prisma/client";

/**
 * True when Prisma rejected a write because a unique constraint would be
 * violated. Used to turn a concurrent idempotent insert into a lookup of the
 * row the other request created.
 */
export function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
