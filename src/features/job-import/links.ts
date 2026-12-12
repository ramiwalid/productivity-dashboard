/** The address of the posting itself, without tracking codes or "/apply" steps. */
export function cleanJobUrl(input: string): URL | null {
  const text = input.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) return null;
  // Links can carry sign-in details. Those are never stored or sent on.
  url.username = "";
  url.password = "";
  if (!url.hash.includes("/")) url.hash = "";

  if (/(^|\.)linkedin\.com$/.test(url.hostname)) {
    const id =
      url.searchParams.get("currentJobId") ?? url.pathname.match(/\/jobs\/view\/(?:.*-)?(\d+)/)?.[1];
    if (id && /^\d+$/.test(id)) return new URL(`https://www.linkedin.com/jobs/view/${id}`);
  }
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.*|gh_src|lever-.*|trk|trackingId|refId|fbclid|gclid|mc_[a-z]+)$/i.test(key)) {
      url.searchParams.delete(key);
    }
  }
  if (/(^|\.)(lever\.co|ashbyhq\.com|workable\.com)$/.test(url.hostname)) {
    url.pathname = url.pathname.replace(/\/(apply|application)\/?$/, "");
    url.search = "";
  }
  return url;
}

/** The part of a hostname a company registers: "jobs.l3harris.com" gives "l3harris.com". */
export function mainDomain(hostname: string): string {
  const labels = hostname.split(".");
  const shared = labels.length > 2 && /^(co|com|org|ac|gov|net)$/.test(labels.at(-2)!);
  return labels.slice(shared ? -3 : -2).join(".");
}

/** Employers whose own career sites leave their name out of the page data. */
const EMPLOYERS: [host: RegExp, name: string, site: string][] = [
  [/(^|\.)amazon\.jobs$/, "Amazon", "https://www.amazon.com"],
  [/^jobs\.apple\.com$/, "Apple", "https://www.apple.com"],
  [/(^|\.)google\.com$/, "Google", "https://www.google.com"],
  [/^lifeattiktok\.com$/, "TikTok", "https://www.tiktok.com"],
  [/(^|\.)(joinbytedance|bytedance)\.com$/, "ByteDance", "https://www.bytedance.com"],
  [/^higher\.gs\.com$/, "Goldman Sachs", "https://www.goldmansachs.com"],
  [/(^|\.)tesla\.com$/, "Tesla", "https://www.tesla.com"],
  [/(^|\.)metacareers\.com$/, "Meta", "https://www.meta.com"],
];

export function knownEmployer(hostname: string) {
  const match = EMPLOYERS.find(([host]) => host.test(hostname));
  return match ? { name: match[1], site: match[2] } : null;
}

/** Sites that host postings for many employers, so their own logo is never the right one. */
const JOB_PLATFORMS =
  /(^|\.)(linkedin|indeed|glassdoor|ziprecruiter|joinhandshake|simplify|wellfound|greenhouse|lever|ashbyhq|myworkdayjobs|myworkdaysite|oraclecloud|icims|smartrecruiters|workable|ultipro|ukg|applytojob|bamboohr|eightfold|jibeapply|rippling|avature|recruitee|jobvite|paylocity|paycomonline|adp|dayforcehcm|pinpointhq|yello|taleo|successfactors|breezy|teamtailor|personio|jobs|gem|notion|google|jobs2web|careerpuck|hibob)\.(com|co|io|ai|net|org|hr|jobs|me|so|site)$/i;

export function isJobPlatform(hostname: string): boolean {
  return JOB_PLATFORMS.test(hostname);
}

const words = (slug: string) =>
  decodeURIComponent(slug)
    .replace(/^XMLNAME-/, "")
    .replace(/-{2,}/g, " - ")
    .replace(/(?<! )[-_]+(?! )/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Workday links spell out the job, which is all there is to go on when the
 * site itself is behind a bot check:
 *   ngc.wd1.myworkdayjobs.com/Northrop_Grumman_External_Site/job/<place>/<title>_<id>
 */
export function detailsFromWorkdayUrl(url: URL) {
  if (!/\.myworkdayjobs\.com$/.test(url.hostname)) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  const job = parts.indexOf("job");
  if (job < 1 || parts.length < job + 2) return null;
  const board = words(parts[job - 1])
    .replace(/\b(external|careers?|jobs?|site|portal|global|us|early|campus|university)\b/gi, "")
    .replace(/(careers?|jobs?)$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const tenant = url.hostname.split(".")[0];
  const role = words(parts.at(-1)!.replace(/_[^_]*$/, "").replace(/_[A-Z]*-?\d[\w-]*$/, ""));
  return {
    role: role || null,
    // "US-MA---Framingham" is how many companies name their offices.
    place:
      parts.length > job + 2
        ? words(parts[job + 1]).replace(/^(?:US|USA) ([A-Z]{2})\b[ -]*(.+)$/, "$2, $1")
        : null,
    tenant,
    // The board name is only a company name if it has a capitalized word.
    board: /[A-Z][a-z]{2,}/.test(board) ? board : null,
  };
}
