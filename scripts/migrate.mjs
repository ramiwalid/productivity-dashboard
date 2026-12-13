// Creates the database if needed and applies any new migrations.
// Runs automatically before `npm run dev` and `npm start`.
import { chmodSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const url = process.env.DATABASE_URL || "file:./data/dashboard.db";
if (url.startsWith("file:")) {
  mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
}

const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
client.close();

// The file can hold your Canvas token, so keep other accounts on this computer out.
if (url.startsWith("file:")) chmodSync(url.slice("file:".length), 0o600);
