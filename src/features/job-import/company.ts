import { isJobPlatform, knownEmployer, mainDomain } from "./links";

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "careers.roblox.com" and "www.pinterestcareers.com" become "roblox" and "pinterest". */
export function nameInHost(hostname: string): string | null {
  if (isJobPlatform(hostname)) return null;
  const label = mainDomain(hostname).split(".")[0];
  return label.replace(/^(careersat|jobsat|with|join|lifeat)(?=.{3})|(-?careers|-?jobs)$/g, "") || null;
}

/** Whether a name and a domain plausibly belong together: "TE Connectivity" and "te". */
function matchesHost(name: string, host: string): boolean {
  const key = squash(name);
  const label = squash(host);
  return key.length > 1 && (key.startsWith(label) || label.startsWith(key));
}

/** Removes "Careers", "External Site" and other wording around a company's name. */
export function tidyCompany(name: string | null | undefined): string | null {
  const tidy = name
    ?.replace(/<!--.*?-->/g, "")
    .replace(/\b(candidate experience|talent acquisition|career|recruiting|external)( \w+)?$/i, "")
    .replace(/\b(external )?(careers?|jobs?) (sites?|pages?|portal)\b.*$/i, "")
    .replace(/\s*\((campus|external|early careers?|university)\)$/i, "")
    .replace(/^(careers?|jobs?) at\b|\b(careers?|jobs?|united states)$/gi, "")
    .replace(/^[\s|–—:·-]+|[\s|–—:·-]+$/g, "")
    .trim();
  return tidy || null;
}

const NOT_A_COMPANY =
  /\b(20\d\d|intern(ship)?s?|co-?op|remote|hybrid|on-?site|full[- ]time|part[- ]time|jobs?|careers?)\b|[()]/i;
const NOT_A_ROLE =
  /^(our )?(careers?|jobs?|job (search|details|board|posting)|posting|home|search|apply|sign in|log ?in|error|page not found|not found|access denied|just a moment|attention required|security check|open (roles|positions))\b.{0,12}$/i;

/** Splits a page title such as "Data Analyst at Acme" or "Data Analyst | Acme Careers". */
export function splitTitle(
  title: string | null,
  hostname: string,
  siteName: string | null,
): { role: string | null; company: string | null } {
  const text =
    title
      ?.replace(/<!--.*?-->/g, "")
      .replace(/\bjob details\b/i, "")
      .replace(/\s+[-|–—]\s+(career page|job id\b.*|jobs?|linkedin jobs)$/i, "")
      .replace(/\s+/g, " ")
      .trim() || null;
  const host = nameInHost(hostname);
  const site = tidyCompany(siteName);
  const last = text?.match(/^(.{3,}?)\s+(?:at|@|\||–|—|::|-)\s+((?:(?!\s(?:at|@|\||–|—|::|-)\s).)+)$/);
  const ending = tidyCompany(last?.[2]);

  let company: string | null;
  const employer = knownEmployer(hostname);
  if (employer) {
    company = employer.name;
  } else if (host) {
    const named = [ending, site].find((name) => name && matchesHost(name, host));
    company = named ?? (host.length <= 3 ? host.toUpperCase() : host[0].toUpperCase() + host.slice(1));
  } else {
    const usable = (name: string | null) =>
      name && !NOT_A_COMPANY.test(name) && !isJobPlatform(`${squash(name.split(" ")[0])}.com`);
    company = [site, ending].find(usable) ?? null;
  }

  const endsWithCompany = ending && company && squash(ending) === squash(company);
  const role = (endsWithCompany ? last![1].trim() : text) || null;
  return { role: role && NOT_A_ROLE.test(role) ? null : role, company };
}
