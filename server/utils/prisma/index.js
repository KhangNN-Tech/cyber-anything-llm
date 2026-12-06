const { PrismaClient } = require("@prisma/client");

// npx prisma introspect
// npx prisma generate
// npx prisma migrate dev --name init -> ensures that db is in sync with schema
// npx prisma migrate reset -> resets the db

const logLevels = ["error", "info", "warn"]; // add "query" to debug query logs
const prisma = new PrismaClient({
  log: logLevels,
});

// Enable SQLite WAL mode and a generous busy timeout so concurrent reads/writes
// across the main server and background worker processes do not fail with SQLITE_BUSY.
if (
  process.env.NODE_ENV !== "test" &&
  prisma._activeProvider === "sqlite" &&
  typeof prisma.$queryRawUnsafe === "function"
) {
  (async () => {
    try {
      await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
      await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 15000;");
    } catch {
      // Ignore if database file is not yet initialized (e.g. during initial setup).
    }
  })();
}

module.exports = prisma;
