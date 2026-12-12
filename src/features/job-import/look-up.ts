import "server-only";
import * as cheerio from "cheerio";
import { todayLocal } from "@/lib/dates";
import { formatLocations } from "./details";
import { nameInHost } from "./company";
import { readEmployerPage } from "./employer-pages";
import { fetchPublic } from "./fetch";
import { detailsFromWorkdayUrl, knownEmployer } from "./links";
import { readPage } from "./page";
import { buildPosting } from "./posting";
import { readFromApi } from "./sources";
import { cleanText } from "./text";
import type { JobPosting } from "./types";

/**
 * Reads everything it can about the job behind a link. Null means nothing
 * useful, and "busy" means the site asked to be tried again later.
 */
export async function lookUpJob(url: URL): Promise<JobPosting | "busy" | null> {
  let busy = false;
  const today = todayLocal();
  const page = await fetchPublic(url, "text/html,application/xhtml+xml", () => {
    busy = true;
  });
  if (page?.type.includes("html")) {
    const html = page.body.toString("utf8");
    const fromPage =
      readEmployerPage(html, page.url, today) ?? readPage(html, page.url, today);
    if (fromPage.reliable) return nameProperly(fromPage, page.url);
    const fromApi = await readFromApi(page.url, html, today);
    if (fromApi) return fromApi;
    if (fromPage.role) return fromPage;
  }
  // Some career sites turn apps away but publish the same jobs through an API.
  const job = (await readFromApi(url, "", today)) ?? (await fromWorkdayLink(url));
  return job ?? (busy ? "busy" : employerOnly(url));
}

/** A company's own site that can't be read still says who the employer is. */
async function employerOnly(url: URL): Promise<JobPosting | null> {
  const host = nameInHost(url.hostname);
  const employer = knownEmployer(url.hostname);
  const site = employer ? { name: employer.name, url: employer.site } : host && (await findCompanySite(host));
  if (!site) return null;
  return {
    ...buildPosting({ company: site.name, companySite: site.url }, todayLocal()),
    type: "internship",
  };
}

/** The fallback for Workday sites that only let people in, not apps. */
async function fromWorkdayLink(url: URL): Promise<JobPosting | null> {
  const details = detailsFromWorkdayUrl(url);
  if (!details?.role) return null;
  const site = await findCompanySite(details.tenant);
  return buildPosting(
    {
      role: details.role,
      company: site?.name ?? details.board,
      location: formatLocations([details.place], false),
      companySite: site?.url ?? null,
      reliable: false,
    },
    todayLocal(),
  );
}

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Names taken from a web address lose their capitals, so "L3harris" needs looking up. */
async function nameProperly(posting: JobPosting, url: URL): Promise<JobPosting> {
  const host = nameInHost(url.hostname);
  if (!host || knownEmployer(url.hostname) || posting.company?.toLowerCase() !== host) return posting;
  const site = await findCompanySite(host);
  return site ? { ...posting, company: site.name, companySite: site.url } : posting;
}

const LEGAL_ENDING = /[,\s]+(inc|llc|ltd|corp|corporation|co|plc|gmbh|limited|company)\.?$/i;

/**
 * Tries "<name>.com" and accepts it only if the page names itself the same way,
 * so "motorolasolutions" becomes "Motorola Solutions" but a lookalike is ignored.
 */
export async function findCompanySite(name: string): Promise<{ name: string; url: string } | null> {
  const key = squash(name.replace(LEGAL_ENDING, "").replace(/\.com$/i, ""));
  if (key.length < 3) return null;
  const page = await fetchPublic(`https://www.${key}.com`, "text/html");
  if (!page?.type.includes("html")) return null;
  const $ = cheerio.load(page.body.toString("utf8"));
  const titles = [
    $('meta[property="og:site_name"]').attr("content"),
    ...$("title").first().text().split(/[|–—:·•®™]| - /),
  ];
  for (const title of titles) {
    const words = cleanText(title)?.split(" ") ?? [];
    // Short names are often ordinary words, so those have to match in full.
    for (let count = words.length; count > 0 && (count === words.length || key.length > 4); count--) {
      const text = words.slice(0, count).join(" ");
      if (squash(text) === key) return { name: text.replace(/[,.]$/, ""), url: page.url.origin };
    }
  }
  return null;
}
