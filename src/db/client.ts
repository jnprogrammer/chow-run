import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";
import { env } from "../config/env.ts";

type Db = ReturnType<typeof drizzle<typeof schema>>;

let db: Db | undefined;

/**
 * Lazily connect, so `next build` works without a database.
 * Connection settings come only from env vars: the app never knows where it's running.
 */
export function getDb(): Db {
  if (!db) {
    const client = postgres(env.DATABASE_URL, { max: 10 });
    db = drizzle(client, { schema });
  }
  return db;
}
