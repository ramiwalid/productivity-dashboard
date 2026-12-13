import "server-only";
import { canvasOrigin } from "./address";

const TIMEOUT_MS = 20_000;
const MAX_PAGES = 20;

/** A problem worth telling the person about, in words they can act on. */
export class CanvasError extends Error {
  constructor(
    message: string,
    /** What has to be corrected, or null for trouble that passes by itself. */
    readonly wrong: "address" | "token" | null,
  ) {
    super(message);
  }
}

export type CanvasAccess = { origin: string; token: string };

/** The Canvas address and token from .env, or null when they aren't there. */
export function envAccess(): CanvasAccess | null {
  const address = process.env.CANVAS_URL?.trim();
  const token = process.env.CANVAS_ACCESS_TOKEN?.trim();
  if (!address && !token) return null;
  const origin = address && canvasOrigin(address);
  if (!origin || !token) {
    const setting = origin ? "CANVAS_ACCESS_TOKEN" : "CANVAS_URL";
    throw new CanvasError(`Canvas isn't connected. Your .env file needs a valid ${setting}.`, origin ? "token" : "address");
  }
  return { origin, token };
}

/** One read from Canvas's API. The token only ever goes to your own Canvas. */
async function read({ origin, token }: CanvasAccess, url: string) {
  const { host } = new URL(origin);
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(url, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new CanvasError(`Couldn't reach ${host}. Check the address and your connection.`, null);
  }
  if (response.status === 401) {
    throw new CanvasError(
      "Canvas didn't accept your access token. It may have expired, or been copied only partly.",
      "token",
    );
  }
  if (response.status >= 300 && response.status < 400) {
    throw new CanvasError(`${host} sent the app somewhere else. Check the Canvas address.`, "address");
  }
  if (response.ok) {
    try {
      body = await response.json();
    } catch {
      // Not Canvas, or cut short. Reported below.
    }
  }
  if (typeof body !== "object" || body === null) {
    throw new CanvasError(`${host} didn't answer like Canvas does (${response.status}).`, null);
  }
  return { body, headers: response.headers };
}

/** Checks that a token works, and says whose it is. */
export async function fetchAccountName(access: CanvasAccess): Promise<string | null> {
  const { body } = await read(access, `${access.origin}/api/v1/users/self`);
  const name = "name" in body && body.name;
  return typeof name === "string" ? name.slice(0, 200) : null;
}

/** Everything on your Canvas planner between two dates. Only ever reads. */
export async function fetchPlanner(
  access: CanvasAccess,
  from: string,
  to: string,
): Promise<unknown[]> {
  const items: unknown[] = [];
  const query = new URLSearchParams({ start_date: from, end_date: to, per_page: "100" });
  let next: string | undefined = `${access.origin}/api/v1/planner/items?${query}`;
  for (let page = 0; next; page++) {
    // A list that stopped halfway would look like deleted assignments, so
    // anything unexpected is an error.
    if (page === MAX_PAGES || new URL(next).origin !== access.origin) {
      throw new CanvasError("Canvas sent something unexpected.", null);
    }
    const { body, headers } = await read(access, next);
    if (!Array.isArray(body)) throw new CanvasError("Canvas sent something unexpected.", null);
    items.push(...body);
    next = headers.get("link")?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
  }
  return items;
}
