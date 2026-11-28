// Runs before test modules load. Point the whole app (Prisma picks up
// DATABASE_URL) at the test database so e2e never touches the dev database.
process.env.DATABASE_URL =
  process.env.DATABASE_URL_TEST ?? process.env.DATABASE_URL;
process.env.NODE_ENV = process.env.NODE_ENV ?? "test";
