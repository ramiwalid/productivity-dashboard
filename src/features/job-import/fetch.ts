import "server-only";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { setTimeout } from "node:timers/promises";

const TIMEOUT_MS = 12_000;
const MAX_RETRIES = 2;
const MAX_RETRY_WAIT_S = 5;
const MAX_REDIRECTS = 6;
const MAX_BYTES = 8_000_000;

// Links and the pages behind them are untrusted, so they must not be able to
// make this app call your router, other devices or services on this computer.
const privateNetworks = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  privateNetworks.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
  ["::", 127],
  ["64:ff9b::", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  privateNetworks.addSubnet(network, prefix, "ipv6");
}

export function isPrivateAddress(address: string): boolean {
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)?.[1];
  const ip = mapped ?? address;
  // IPv4 written inside IPv6 in hex form is never a normal public address.
  if (!mapped && /^::ffff:/i.test(ip)) return true;
  return privateNetworks.check(ip, isIP(ip) === 6 ? "ipv6" : "ipv4");
}

async function assertPublic(url: URL) {
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only web links can be opened");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new Error("This link points to a private network");
  }
}

export type Fetched = { url: URL; type: string; body: Buffer };

/** Downloads a public URL. Returns null if it's missing, refused, too big or too slow. */
export async function fetchPublic(
  address: string | URL,
  accept: string,
  onBusy?: () => void,
): Promise<Fetched | null> {
  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let url = new URL(address);
    let retries = 0;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublic(url);
      const response = await fetch(url, {
        redirect: "manual",
        signal,
        cache: "no-store",
        headers: {
          accept,
          "accept-language": "en-US,en;q=0.9",
          "user-agent": "Mozilla/5.0 (compatible; JobLinkPreview/1.0)",
        },
      });
      const next = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && next) {
        await response.body?.cancel();
        url = new URL(next, url);
        continue;
      }
      if (response.status === 429) {
        // "Too many requests." LinkedIn says this at random, so wait and ask again.
        await response.body?.cancel();
        const wait = Number(response.headers.get("retry-after") ?? 2 * (retries + 1));
        if (retries === MAX_RETRIES || !(wait <= MAX_RETRY_WAIT_S)) {
          onBusy?.();
          return null;
        }
        await setTimeout(wait * 1000);
        retries++;
        hop--; // Asking again isn't a redirect.
        continue;
      }
      if (!response.ok || !response.body) {
        await response.body?.cancel();
        return null;
      }
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        size += chunk.length;
        if (size > MAX_BYTES) return null;
        chunks.push(chunk);
      }
      return { url, type: response.headers.get("content-type") ?? "", body: Buffer.concat(chunks) };
    }
  } catch {
    // Unreachable and refused look the same to the person pasting a link.
  }
  return null;
}

export async function fetchJson(address: string): Promise<unknown> {
  const result = await fetchPublic(address, "application/json");
  try {
    return result && JSON.parse(result.body.toString("utf8"));
  } catch {
    return null;
  }
}
