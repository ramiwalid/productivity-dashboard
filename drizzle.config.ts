import { defineConfig } from "drizzle-kit";

// Only used to generate SQL from the schema. scripts/migrate.mjs applies it.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
