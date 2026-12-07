/**
 * Apply database migrations in production (no drizzle-kit needed: it's a dev tool).
 * Runs from the worker image: `node src/db/migrate.ts`. Safe to run on every deploy;
 * already-applied migrations are skipped.
 */
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const client = postgres(url, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle(client), { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) });
  console.info("migrations: up to date");
} catch (e) {
  console.error("migrations failed", e);
  process.exitCode = 1;
} finally {
  await client.end();
}
