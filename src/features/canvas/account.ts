import "server-only";
import { db } from "@/db";
import { canvasAccount } from "@/db/schema";
import { type CanvasAccess, envAccess } from "./fetch";

/** Connecting or disconnecting on the Profile page wins over anything in .env. */
export async function canvasAccess(): Promise<CanvasAccess | null> {
  const [saved] = await db.select().from(canvasAccount);
  if (!saved) return envAccess();
  return saved.token ? { origin: saved.origin, token: saved.token } : null;
}

export type CanvasStatus = {
  /** The last address used, to save typing it again. */
  origin: string;
  connected: boolean;
  /** Whose Canvas it is. Unknown when the token comes from .env. */
  name: string | null;
  fromEnv: boolean;
};

/** What the Profile page shows. The token itself never leaves the server. */
export async function canvasStatus(): Promise<CanvasStatus> {
  const [saved] = await db.select().from(canvasAccount);
  if (saved) {
    const { origin, name, token } = saved;
    return { origin, name, connected: token !== null, fromEnv: false };
  }
  try {
    const env = envAccess();
    return { origin: env?.origin ?? "", name: null, connected: env !== null, fromEnv: true };
  } catch {
    return { origin: "", name: null, connected: false, fromEnv: true };
  }
}
