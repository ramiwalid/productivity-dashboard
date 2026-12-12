import * as cheerio from "cheerio";
import {
  deadlineFromText,
  formatLocations,
  formatPay,
  formatPlace,
  jobType,
  payFromText,
  realDeadline,
  toDay,
} from "./details";
import { splitTitle, tidyCompany } from "./company";
import { isJobPlatform, knownEmployer } from "./links";
import { cleanText, htmlToText } from "./text";
import type { JobPosting } from "./types";

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => [value].flat().filter((item) => item != null);
const toNumber = (value: unknown) => {
  const number = Number(typeof value === "string" ? value.replaceAll(",", "") : (value ?? NaN));
  return Number.isFinite(number) ? number : null;
};

/** Finds the schema.org JobPosting that sites embed for search engines. */
function findJobPosting($: cheerio.CheerioAPI): Json | null {
  for (const element of $('script[type="application/ld+json"]').toArray()) {
    let data: unknown;
    try {
      // Raw line breaks inside strings are a common mistake and invalid JSON.
      data = JSON.parse($(element).text().replace(/[\n\r\t]+/g, " "));
    } catch {
      continue;
    }
    const nodes = list(data).flatMap((node) =>
      isObject(node) && node["@graph"] ? list(node["@graph"]) : [node],
    );
    const job = nodes.find((node) => isObject(node) && list(node["@type"]).includes("JobPosting"));
    if (isObject(job)) return job;
  }
  return null;
}

/** The same details marked up with itemprop attributes, as SAP SuccessFactors sites do. */
function findMicrodata($: cheerio.CheerioAPI, hostname: string): Json | null {
  const prop = (name: string) => {
    const element = $(`[itemprop="${name}"]`).first();
    return element.attr("content") ?? (element.text().trim() || undefined);
  };
  const title = prop("title");
  const description = $('[itemprop="description"]')
    .toArray()
    .map((element) => $(element).html() ?? "")
    .sort((a, b) => b.length - a.length)[0];
  if (!title || !description) return null;
  const address = {
    addressLocality: prop("addressLocality"),
    addressRegion: prop("addressRegion"),
    addressCountry: prop("addressCountry"),
  };
  return {
    title,
    description,
    datePosted: prop("datePosted"),
    validThrough: prop("validThrough"),
    employmentType: prop("employmentType"),
    jobLocation: address.addressLocality
      ? { address }
      : (prop("streetAddress") ?? $(".jobGeoLocation").first().text()),
    // The employer field is often an internal code, so the page title is used.
    hiringOrganization: splitTitle($("title").first().text(), hostname, null).company,
  };
}

function readPlace(place: unknown): string | null {
  if (!isObject(place)) return cleanText(place);
  const { address } = place;
  if (!isObject(address)) return cleanText(address) ?? cleanText(place.name);
  const country = address.addressCountry;
  const known = (value: unknown) => {
    const text = cleanText(value);
    return text && /^(unavailable|n\/?a|null|none)$/i.test(text) ? null : text;
  };
  return formatPlace({
    city: known(address.addressLocality),
    region: known(address.addressRegion),
    country: known(isObject(country) ? country.name : country),
  });
}

function readPay(salary: unknown): string | null {
  if (!isObject(salary)) return null;
  const value = isObject(salary.value) ? salary.value : salary;
  const exact = toNumber(value.value);
  return formatPay(
    toNumber(value.minValue) ?? exact,
    toNumber(value.maxValue) ?? exact,
    cleanText(salary.currency) ?? "USD",
    cleanText(value.unitText ?? salary.unitText),
  );
}

/** Resolves a link found on the page, allowing for a missing "https://". */
function resolve(value: unknown, base: URL): string | null {
  const text = cleanText(isObject(value) ? (value.url ?? value.contentUrl) : value);
  if (!text) return null;
  try {
    const url = new URL(/^[\w-]+(\.[\w-]+)+(\/|$)/.test(text) ? `https://${text}` : text, base);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** The employer's website, ignoring profiles on LinkedIn and the like. */
function companyWebsite(candidates: unknown[], base: URL): string | null {
  for (const candidate of candidates) {
    const site = resolve(candidate, base);
    if (site && !isJobPlatform(new URL(site).hostname)) return new URL(site).origin;
  }
  return isJobPlatform(base.hostname) ? null : base.origin;
}

/** Reads a posting from a web page. `url` is where the page ended up after redirects. */
export function readPage(html: string, url: URL, today: string): JobPosting {
  const $ = cheerio.load(html);
  const meta = (name: string) =>
    cleanText($(`meta[property="${name}"], meta[name="${name}"]`).first().attr("content"));
  const employer = knownEmployer(url.hostname);
  const job = findJobPosting($) ?? findMicrodata($, url.hostname);

  if (job) {
    const organization = isObject(job.hiringOrganization)
      ? job.hiringOrganization
      : { name: job.hiringOrganization };
    const role = cleanText(job.title) ?? cleanText(job.name);
    const company = employer?.name ?? tidyCompany(cleanText(organization.name));
    const description = htmlToText(job.description);
    const posted = toDay(job.datePosted);
    // LinkedIn's date is when its own listing expires, not the employer's deadline.
    const expires = /linkedin\.com$/.test(url.hostname) ? null : toDay(job.validThrough);
    return {
      company,
      role,
      type: jobType(role, job.employmentType),
      location: formatLocations(
        list(job.jobLocation).map(readPlace),
        list(job.jobLocationType).includes("TELECOMMUTE"),
      ),
      salary: readPay(job.baseSalary) ?? payFromText(description),
      deadline: deadlineFromText(description, today) ?? realDeadline(expires, posted, today),
      postedDate: posted,
      description,
      companySite: employer?.site ?? companyWebsite([organization.sameAs, organization.url], url),
      logoUrls: [resolve(organization.logo, url)].filter((logo) => logo !== null),
      reliable: Boolean(company && role),
    };
  }

  const title = meta("og:title") ?? cleanText($("title").first().text());
  const { role, company } = splitTitle(
    title ?? cleanText($("h1").first().text()),
    url.hostname,
    employer?.name ?? meta("og:site_name"),
  );
  const description = meta("og:description") ?? meta("description");
  return {
    company: employer?.name ?? company,
    role,
    type: jobType(role, null),
    location: null,
    salary: payFromText(description),
    deadline: deadlineFromText(description, today),
    postedDate: null,
    description,
    companySite: employer?.site ?? companyWebsite([], url),
    logoUrls: [],
    reliable: Boolean(employer && role),
  };
}
