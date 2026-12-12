import "server-only";
import { createHash } from "node:crypto";
import * as cheerio from "cheerio";
import sharp from "sharp";
import { db } from "@/db";
import { logos } from "@/db/schema";
import { fetchPublic } from "./fetch";
import { mainDomain } from "./links";
import { findCompanySite } from "./look-up";
import type { JobPosting } from "./types";

const SIZE = 160;
const MAX_TRIES = 5;
const DARK = "#1f2937";

const TIME_LIMIT_MS = 8_000;

type LogoSource = Pick<JobPosting, "company" | "companySite" | "logoUrls">;

/** Finds, tidies and stores the company's logo. Returns its id, or null if there isn't one. */
export async function saveLogo(source: LogoSource): Promise<string | null> {
  // A logo is nice to have, so a slow site shouldn't hold up everything else.
  const tooSlow = new Promise<null>((resolve) => setTimeout(resolve, TIME_LIMIT_MS, null));
  const data = await Promise.race([findLogo(source).catch(() => null), tooSlow]);
  if (!data) return null;
  const id = createHash("sha256").update(data).digest("hex").slice(0, 32);
  await db.insert(logos).values({ id, data }).onConflictDoNothing();
  return id;
}

export async function findLogo(posting: LogoSource): Promise<Buffer | null> {
  const direct = await firstGoodLogo(posting.logoUrls);
  if (direct?.square) return direct.data;

  // Wide wordmarks are hard to read in a small tile, so look for a square icon.
  const site =
    posting.companySite ?? (posting.company && (await findCompanySite(posting.company))?.url);
  if (!site) return direct?.data ?? null;
  const domain = mainDomain(new URL(site).hostname);
  const icon =
    (await firstGoodLogo(await siteIcons(`https://www.${domain}`))) ??
    (await firstGoodLogo(await siteIcons(site))) ??
    // Some company sites refuse apps. Google's icon service already has theirs,
    // and learns nothing from this but the company's web address.
    (await firstGoodLogo([`https://www.google.com/s2/favicons?domain=${domain}&sz=128`]));
  return icon?.data ?? direct?.data ?? null;
}

async function firstGoodLogo(urls: string[]) {
  let fallback: Logo | null = null;
  for (const url of urls.slice(0, MAX_TRIES)) {
    const image = await fetchPublic(url, "image/png,image/svg+xml,image/webp,image/*");
    const logo = image && (await toTile(image.body));
    if (logo?.square) return logo;
    fallback ??= logo;
  }
  return fallback;
}

/** The icons a website offers for home screens and tabs, largest first. */
async function siteIcons(site: string): Promise<string[]> {
  const page = await fetchPublic(site, "text/html");
  if (!page?.type.includes("html")) return [];
  const $ = cheerio.load(page.body.toString("utf8"));
  const icons = $('link[rel~="icon"], link[rel^="apple-touch-icon"]')
    .toArray()
    .flatMap((element) => {
      const href = $(element).attr("href");
      if (!href || !URL.canParse(href, page.url)) return [];
      const rel = $(element).attr("rel") ?? "";
      const size = parseInt($(element).attr("sizes") ?? "", 10);
      const guess = rel.startsWith("apple") ? 180 : /\.svg/.test(href) ? 170 : 16;
      return [{ href: new URL(href, page.url).href, size: size || guess }];
    })
    .filter(({ href }) => !/\.ico(\?|$)/.test(href))
    .sort((a, b) => b.size - a.size)
    .map(({ href }) => href);
  return [...new Set([...icons, new URL("/apple-touch-icon.png", page.url).href])];
}

type Logo = { data: Buffer; square: boolean };

/**
 * Redraws an image as a small square tile. Re-encoding also means nothing
 * from the original file, such as a script inside an SVG, is ever stored.
 */
async function toTile(input: Buffer): Promise<Logo | null> {
  try {
    const original = sharp(input, { density: 300, limitInputPixels: 40_000_000 });
    const { width = 0, height = 0, format } = await original.metadata();
    if (format !== "svg" && Math.min(width, height) < 24) return null;

    const { data, info } = await original
      .resize(SIZE, SIZE, { fit: "inside" })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    let visible = 0;
    let light = 0;
    let clear = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) {
        clear++;
        continue;
      }
      visible++;
      if (Math.min(data[i], data[i + 1], data[i + 2]) > 225) light++;
    }
    const pixels = info.width * info.height;
    // Blank images and tracking pixels.
    if (visible < pixels * 0.01) return null;

    const transparent = clear > pixels * 0.05;
    const ratio = info.width / info.height;
    const square = ratio > 0.7 && ratio < 1.45;
    // White logos drawn for dark headers would vanish on a white tile.
    const background = transparent && light > visible * 0.85 ? DARK : "#ffffff";
    const inner = transparent || !square ? Math.round(SIZE * 0.8) : SIZE;
    const tile = await sharp(data, { raw: info })
      .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .extend({
        top: Math.floor((SIZE - inner) / 2),
        bottom: Math.ceil((SIZE - inner) / 2),
        left: Math.floor((SIZE - inner) / 2),
        right: Math.ceil((SIZE - inner) / 2),
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .flatten({ background })
      .webp({ quality: 88 })
      .toBuffer();
    return { data: tile, square };
  } catch {
    return null; // Not an image sharp can read.
  }
}
