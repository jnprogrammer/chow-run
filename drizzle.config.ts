import { defineConfig } from "drizzle-kit";

export default defineConfig({
  // Every module's tables are gathered in one place for migrations.
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://chowrun:chowrun@localhost:5432/chowrun",
  },
});
