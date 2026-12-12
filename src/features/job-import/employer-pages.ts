import * as cheerio from "cheerio";
import { addDays } from "@/lib/dates";
import { formatLocations, formatPay, formatPlace, toDay } from "./details";
import { knownEmployer } from "./links";
import { array, buildPosting, object, parse } from "./posting";
import { cleanText, htmlToText } from "./text";
import type { JobPosting } from "./types";

/** Popular sites that put the posting in the page, but not in the standard format. */
export function readEmployerPage(html: string, url: URL, today: string): JobPosting | null {
  const $ = cheerio.load(html);
  const host = url.hostname;
  const employer = knownEmployer(host);
  const details = /(^|\.)linkedin\.com$/.test(host)
    ? linkedIn($, today)
    : host === "jobs.apple.com"
      ? apple(html)
      : host === "lifeattiktok.com"
        ? tikTok(html)
        : host === "higher.gs.com"
          ? goldmanSachs($)
          : /(^|\.)google\.com$/.test(host)
            ? google($)
            : null;
  if (!details?.role) return null;
  return buildPosting(
    { ...details, company: details.company ?? employer?.name, companySite: employer?.site ?? null },
    today,
  );
}

type Details = Parameters<typeof buildPosting>[0];

/** LinkedIn leaves out its structured data on some requests, but always has a header. */
function linkedIn($: cheerio.CheerioAPI, today: string): Details {
  const card = $(".top-card-layout").first();
  const days = card
    .find(".posted-time-ago__text")
    .text()
    .match(/(\d+)\s+(hour|day)s? ago/);
  const criteria = $(".description__job-criteria-item")
    .toArray()
    .find((item) => /employment type/i.test($(item).find("h3").text()));
  const logo = card.find("img[data-delayed-url]").first().attr("data-delayed-url");
  return {
    role: cleanText(card.find(".top-card-layout__title").first().text()),
    company: cleanText(card.find(".topcard__org-name-link").first().text()),
    location: cleanText(card.find(".topcard__flavor--bullet").first().text()),
    employment: criteria && $(criteria).find(".description__job-criteria-text").text(),
    description: htmlToText($(".show-more-less-html__markup").first().html()),
    postedDate: days ? addDays(today, days[2] === "day" ? -Number(days[1]) : 0) : null,
    logoUrls: logo ? [logo] : [],
  };
}

function apple(html: string): Details {
  const text = html.match(/__staticRouterHydrationData = JSON\.parse\(("(?:[^"\\]|\\.)*")\)/)?.[1];
  let data: string | undefined;
  try {
    data = text && JSON.parse(text);
  } catch {
    return {};
  }
  const job = object(object(object(parse(data).loaderData).jobDetails).jobsData);
  return {
    role: cleanText(job.postingTitle),
    location: formatLocations(
      array(job.locations).map((place) =>
        formatPlace({
          city: cleanText(place.city) ?? cleanText(place.name),
          region: cleanText(place.stateProvince),
          country: cleanText(place.countryName),
        }),
      ),
      job.homeOffice === true,
    ),
    employment: job.employmentType === "Standard" ? "full-time" : job.employmentType,
    description: htmlToText(
      [job.jobSummary, job.description, job.minimumQualifications, job.preferredQualifications]
        .filter(Boolean)
        .join("\n\n"),
    ),
    postedDate: toDay(job.postDateInGMT),
  };
}

function tikTok(html: string): Details {
  const $ = cheerio.load(html);
  const title = $("h1").first();
  const data = html.replaceAll('\\"', '"');
  const city = data.match(
    /"city_info":\{.*?"en_name":"([^"]+)".*?"parent":(?:null|\{.*?"en_name":"([^"]+)")/,
  );
  // The description follows the title and starts with one of these headings.
  const body = htmlToText($("body").html())
    ?.split(/\n(?=Responsibilities\n)/)[1]
    ?.split(/\n(?:Company\n• About TikTok|Apply Now)\n/)[0];
  return {
    role: cleanText(title.text()),
    location: formatPlace({ city: city?.[1] ?? null, region: city?.[2] ?? null, country: null }),
    employment: data.match(/"recruit_type":\{.*?"en_name":"([^"]+)"/)?.[1],
    description: body ?? null,
  };
}

function goldmanSachs($: cheerio.CheerioAPI): Details {
  const job = object(object(object(parse($("#__NEXT_DATA__").text()).props).pageProps).role);
  const pay = object(job.compensation);
  const amount = (value: unknown) => (typeof value === "number" ? value : null);
  return {
    role: cleanText(job.jobTitle),
    location: formatLocations(
      array(job.locations).map((place) =>
        formatPlace({
          city: cleanText(place.city),
          region: cleanText(place.state),
          country: cleanText(place.country),
        }),
      ),
      false,
    ),
    salary: formatPay(
      amount(pay.minSalary),
      amount(pay.maxSalary),
      cleanText(pay.currency) ?? "USD",
      (amount(pay.minSalary) ?? 0) >= 1000 ? "year" : "hour",
    ),
    description: htmlToText(job.descriptionHtml),
  };
}

function google($: cheerio.CheerioAPI): Details {
  const heading = $("h2")
    .toArray()
    .find((element) => $("title").text().includes($(element).text().trim()) && $(element).text());
  if (!heading) return {};
  const card = $(heading).closest("[data-id]");
  const pin = card
    .find("i")
    .toArray()
    .find((icon) => $(icon).text() === "place");
  const places = pin
    ? $(pin)
        .parent()
        .find("span")
        .toArray()
        .filter((span) => $(span).children().length === 0)
        .map((span) => $(span).text().replace(/^;\s*/, ""))
        .filter((text) => text && !text.startsWith("+"))
    : [];
  card.find("i, button").remove(); // Icons are drawn from words, like "info_outline".
  const sections = card
    .find("h3")
    .toArray()
    .map((section) => $(section).parent().html() ?? "");
  return {
    role: cleanText($(heading).text()),
    location: formatLocations(places, false),
    description: htmlToText([...new Set(sections)].join("<br><br>")),
  };
}
