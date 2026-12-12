import "server-only";

const TIMEOUT_MS = 20_000;
const MAX_PAGES = 20;

/** A problem worth telling the person about, in words they can act on. */
export class CanvasError extends Error {
  constructor(
    message: string,
    /** It won't fix itself, so it's worth interrupting for. */
    readonly needsFixing: boolean,
  ) {
    super(message);
  }
}

/** The Canvas address and token from .env, or null when Canvas isn't set up. */
export function canvasConfig() {
  const address = process.env.CANVAS_URL?.trim();
  const token = process.env.CANVAS_ACCESS_TOKEN?.trim();
  if (!address && !token) return null;
  if (!address || !token) {
    const missing = address ? "CANVAS_ACCESS_TOKEN" : "CANVAS_URL";
    throw new CanvasError(`Canvas isn't connected yet. Add ${missing} to your .env file.`, true);
  }
  // The token is as good as a password, so it's never sent unencrypted.
  if (!URL.canParse(address) || new URL(address).protocol !== "https:") {
    throw new CanvasError(
      "CANVAS_URL in your .env file should look like https://yourschool.instructure.com.",
      true,
    );
  }
  return { origin: new URL(address).origin, token };
}

/** Everything on your Canvas planner between two dates. Only ever reads. */
export async function fetchPlanner(
  { origin, token }: { origin: string; token: string },
  from: string,
  to: string,
): Promise<unknown[]> {
  const items: unknown[] = [];
  const query = new URLSearchParams({ start_date: from, end_date: to, per_page: "100" });
  let next: string | undefined = `${origin}/api/v1/planner/items?${query}`;
  const { host } = new URL(origin);

  for (let page = 0; next; page++) {
    // The token only ever goes to your own Canvas. A list that stopped halfway
    // would look like deleted assignments, so anything unexpected is an error.
    if (page === MAX_PAGES || new URL(next).origin !== origin) {
      throw new CanvasError("Canvas sent something unexpected.", false);
    }
    let response: Response;
    let body: unknown;
    try {
      response = await fetch(next, {
        headers: { authorization: `Bearer ${token}`, accept: "application/json" },
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      body = response.ok ? await response.json() : null;
    } catch {
      throw new CanvasError(`Couldn't reach ${host}. Check your connection.`, false);
    }
    if (response.status === 401) {
      throw new CanvasError(
        "Canvas didn't accept your access token. It may have expired. Create a new one in Canvas under Account, Settings, New Access Token, and replace CANVAS_ACCESS_TOKEN in your .env file.",
        true,
      );
    }
    if (response.status >= 300 && response.status < 400) {
      throw new CanvasError(
        `${host} sent the app somewhere else. Check CANVAS_URL in your .env file.`,
        true,
      );
    }
    if (!Array.isArray(body)) {
      throw new CanvasError(`Canvas couldn't answer (error ${response.status}).`, false);
    }
    items.push(...body);
    next = response.headers.get("link")?.match(/<([^>]+)>;\s*rel="next"/)?.[1];
  }
  return items;
}
