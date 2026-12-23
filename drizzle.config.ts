import { defineConfig } from "drizzle-kit";

// Generation only. Applied migrations in migrations/ are immutable; review SQL
// constraints, triggers and privileges manually before adding a new migration.
export default defineConfig({
  out: "./migrations/generated",
  schema: "./db/schema.ts",
  dialect: "postgresql",
});
