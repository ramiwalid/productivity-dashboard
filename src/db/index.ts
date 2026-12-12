import "server-only";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

function connect() {
  const client = createClient({
    url: process.env.DATABASE_URL || "file:./data/dashboard.db",
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });
  return drizzle(client, { schema });
}

// Reuse one connection across hot reloads in development.
const globalForDb = globalThis as { db?: ReturnType<typeof connect> };
export const db = (globalForDb.db ??= connect());
