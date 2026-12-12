import "server-only";
import * as cheerio from "cheerio";
import { nameInHost, tidyCompany } from "./company";
import { formatLocations, formatPay, formatPlace, toDay } from "./details";
import { fetchJson } from "./fetch";
import { array, buildPosting, object, parse } from "./posting";
import { cleanText, htmlToText } from "./text";

/**
 * Platforms whose pages carry little or no structured data but which publish
 * the same posting through a public API. Others are read from the page itself.
 */
export async function readFromApi(url: URL, html: string, today: string) {
  return (
    (await greenhouse(url, html, today)) ??
    (await oracle(url, html, today)) ??
    (await smartRecruiters(url, html, today)) ??
    (await workable(url, html, today)) ??
    (await bambooHr(url, html, today)) ??
    rippling(url, html, today) ??
    ultiPro(url, html, today)
  );
}

const ogImage = (html: string) => {
  const image = cheerio.load(html)('meta[property="og:image"]').attr("content");
  return image?.startsWith("https://") ? [image] : [];
};

async function greenhouse(url: URL, html: string, today: string) {
  // Also covers career sites that embed a Greenhouse board and pass its job id.
  const hosted = /(^|\.)greenhouse\.io$/.test(url.hostname);
  const id = hosted
    ? (url.pathname.match(/\/jobs\/(\d+)/)?.[1] ?? url.searchParams.get("token"))
    : url.searchParams.get("gh_jid");
  const board = hosted
    ? (url.searchParams.get("for") ?? url.pathname.match(/^\/([\w-]+)\/jobs\//)?.[1])
    : (html.match(
        /greenhouse\.io\/(?:v1\/boards\/|embed\/job_board(?:\/js)?\?for=)([\w-]+)/,
      )?.[1] ?? nameInHost(url.hostname));
  if (!id || !board) return null;
  const job = object(
    await fetchJson(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${encodeURIComponent(id)}`,
    ),
  );
  if (!job.title) return null;
  const description = htmlToText(job.content);
  return buildPosting(
    {
      role: cleanText(job.title),
      company: cleanText(job.company_name),
      location: cleanText(object(job.location).name),
      description,
      postedDate: toDay(job.first_published),
      deadline: toDay(job.application_deadline),
      companySite: hosted ? null : url.origin,
      logoUrls: hosted ? ogImage(html) : [],
    },
    today,
  );
}

async function oracle(url: URL, html: string, today: string) {
  if (!/\.oraclecloud\.com$/.test(url.hostname)) return null;
  const [, site, id] = url.pathname.match(/\/sites\/([\w-]+)\/(?:.*\/)?job\/(\w+)/) ?? [];
  if (!id) return null;
  const finder = encodeURIComponent(`ById;Id="${id}",siteNumber=${site}`);
  const data = object(
    await fetchJson(
      `${url.origin}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=${finder}`,
    ),
  );
  const job = array(data.items)[0];
  if (!job?.Title) return null;
  const description = htmlToText(
    [
      job.ExternalDescriptionStr,
      job.ExternalResponsibilitiesStr,
      job.ExternalQualificationsStr,
    ]
      .filter(Boolean)
      .join("<br><br>"),
  );
  const $ = cheerio.load(html);
  const siteName = cleanText($('meta[property="og:site_name"]').attr("content") ?? $("title").text());
  return buildPosting(
    {
      role: cleanText(job.Title),
      company: tidyCompany(siteName),
      location: formatLocations(
        [job, ...array(job.secondaryLocations)].map((place) =>
          (cleanText(place.PrimaryLocation ?? place.Name) ?? "").replace(/, United States$/, ""),
        ),
        false,
      ),
      employment: job.JobSchedule,
      description,
      postedDate: toDay(job.ExternalPostedStartDate),
      deadline: toDay(job.ExternalPostedEndDate),
    },
    today,
  );
}

async function smartRecruiters(url: URL, html: string, today: string) {
  if (!/(^|\.)smartrecruiters\.com$/.test(url.hostname)) return null;
  const [, company, id] = url.pathname.match(/^\/([\w-]+)\/(\d+)/) ?? [];
  if (!id) return null;
  const job = object(
    await fetchJson(`https://api.smartrecruiters.com/v1/companies/${company}/postings/${id}`),
  );
  if (!job.name) return null;
  const place = object(job.location);
  const sections = object(object(job.jobAd).sections);
  return buildPosting(
    {
      role: cleanText(job.name),
      company: cleanText(object(job.company).name),
      location: formatLocations(
        [[place.city, place.region].map(cleanText).filter(Boolean).join(", ")],
        place.remote === true,
      ),
      employment: object(job.typeOfEmployment).label,
      description: htmlToText(
        ["jobDescription", "qualifications", "additionalInformation", "companyDescription"]
          .map((key) => object(sections[key]).text ?? "")
          .join("<br><br>"),
      ),
      postedDate: toDay(job.releasedDate),
      logoUrls: ogImage(html),
    },
    today,
  );
}

async function workable(url: URL, html: string, today: string) {
  if (url.hostname !== "apply.workable.com") return null;
  const [, account, id] = url.pathname.match(/^\/([\w-]+)\/j\/(\w+)/) ?? [];
  if (!id) return null;
  const job = object(
    await fetchJson(`https://apply.workable.com/api/v2/accounts/${account}/jobs/${id}`),
  );
  if (!job.title) return null;
  const role = cleanText(job.title);
  const title = cleanText(cheerio.load(html)('meta[property="og:title"]').attr("content"));
  // The page title is always "<role> - <company>".
  const company = role && title?.startsWith(`${role} - `) ? title.slice(role.length + 3) : null;
  return buildPosting(
    {
      role,
      company,
      location: formatLocations(
        [object(job.location), ...array(job.locations)].map((place) =>
          [place.city, place.region, place.countryCode === "US" ? null : place.country]
            .map(cleanText)
            .filter(Boolean)
            .join(", "),
        ),
        job.remote === true,
      ),
      employment: job.type,
      description: htmlToText([job.description, job.requirements, job.benefits].join("<br><br>")),
      postedDate: toDay(job.published),
      logoUrls: ogImage(html).filter((image) => !/facebook-preview|open_graph/.test(image)),
    },
    today,
  );
}

async function bambooHr(url: URL, html: string, today: string) {
  const id = url.pathname.match(/^\/careers\/(\d+)/)?.[1];
  if (!/\.bamboohr\.com$/.test(url.hostname) || !id) return null;
  const data = object(await fetchJson(`${url.origin}/careers/${id}/detail`));
  const job = object(object(data.result).jobOpening);
  if (!job.jobOpeningName) return null;
  const place = object(job.location);
  const description = htmlToText(job.description);
  const $ = cheerio.load(html);
  return buildPosting(
    {
      role: cleanText(job.jobOpeningName),
      company: cleanText($('meta[property="og:site_name"]').attr("content")),
      location: formatPlace({
        city: cleanText(place.city),
        region: cleanText(place.state),
        country: cleanText(place.addressCountry),
      }),
      employment: job.employmentStatusLabel,
      salary: cleanText(job.compensation),
      description,
      postedDate: toDay(job.datePosted),
    },
    today,
  );
}

function rippling(url: URL, html: string, today: string) {
  if (url.hostname !== "ats.rippling.com") return null;
  const page = parse(cheerio.load(html)("#__NEXT_DATA__").text());
  const data = object(object(object(page.props).pageProps).apiData);
  const job = object(data.jobPost);
  const board = object(data.jobBoard);
  if (!job.name) return null;
  const text = object(job.description);
  const logo = object(board.logo).url;
  return buildPosting(
    {
      role: cleanText(job.name),
      company: cleanText(job.companyName ?? board.companyName ?? board.title),
      location: formatLocations([job.workLocations].flat().map(cleanText), false),
      employment: object(job.employmentType).label,
      description: htmlToText([text.role, text.company].filter(Boolean).join("<br><br>")),
      postedDate: toDay(job.createdOn),
      logoUrls: typeof logo === "string" ? [logo] : [],
    },
    today,
  );
}

/** The page never names the employer, so the person is asked to fill that in. */
function ultiPro(url: URL, html: string, today: string) {
  if (!/(^|\.)ultipro\.(com|ca)$|(^|\.)ukg\.net$/.test(url.hostname)) return null;
  const start = html.indexOf("CandidateOpportunityDetail({");
  if (start < 0) return null;
  const line = html.slice(start + "CandidateOpportunityDetail(".length);
  const job = parse(line.slice(0, line.search(/\}\);?\s*(\r?\n|<)/) + 1));
  if (!job.Title) return null;
  const description = htmlToText(job.Description);
  const amount = (value: unknown) => (typeof value === "number" ? value : null);
  return buildPosting(
    {
      role: cleanText(job.Title),
      location: formatLocations(
        array(job.Locations).map((item) => {
          const address = object(item.Address);
          return formatPlace({
            city: cleanText(address.City),
            region: cleanText(object(address.State).Code),
            country: cleanText(object(address.Country).Name),
          });
        }),
        false,
      ),
      employment: job.FullTime === false ? "part-time" : "full-time",
      salary:
        formatPay(amount(job.CompensationHourlyMinimum), amount(job.CompensationHourlyMaximum), "USD", "hour") ??
        formatPay(amount(job.CompensationAnnualMinimum), amount(job.CompensationAnnualMaximum), "USD", "year"),
      description,
      postedDate: toDay(job.PostedDate),
    },
    today,
  );
}
