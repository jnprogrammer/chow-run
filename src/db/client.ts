import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";
import { env } from "../config/env.ts";

export type Db = ReturnType<typeof drizzle<typeof schema>>;
/** A transaction handle; has the same query methods as Db. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Either the database or an open transaction, so block functions can join a caller's transaction. */
export type Queryable = Db | Tx;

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
