import { addDays, daysBetween, isDate } from "@/lib/dates";
import type { ApplicationType } from "@/lib/options";

/** Job boards often label internships "full-time", so the title wins. */
export function jobType(role: string | null, employmentType: unknown): ApplicationType {
  const title = role ?? "";
  if (/\bco[- ]?op\b/i.test(title)) return "co_op";
  if (/\bintern(s|ship|ships)?\b|\bsummer (analyst|associate)\b/i.test(title)) return "internship";
  const label = [employmentType].flat().join(" ").toLowerCase();
  if (/intern/.test(label)) return "internship";
  if (/co-?op/.test(label)) return "co_op";
  if (/full/.test(label)) return "full_time";
  if (/part/.test(label)) return "part_time";
  if (/contract|temporary/.test(label)) return "contract";
  return "full_time";
}

const UNITS: Record<string, string> = {
  hour: "/hr",
  day: "/day",
  week: "/week",
  month: "/month",
  year: "/yr",
};

export function formatPay(
  min: number | null,
  max: number | null,
  currency: string,
  unit: string | null,
): string | null {
  const amounts = [...new Set([min, max])].filter((n): n is number => n !== null && n > 0);
  if (amounts.length === 0) return null;
  const stated = unit?.toLowerCase().replace(/ly$/, "") ?? "";
  // Some sites label hourly rates as yearly. Nobody is paid $48 a year.
  const suffix = UNITS[stated === "year" && Math.max(...amounts) < 1000 ? "hour" : stated] ?? "";
  try {
    const format = (amount: number) =>
      amount.toLocaleString("en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        maximumFractionDigits: 2,
      });
    return amounts.map(format).join("–") + suffix;
  } catch {
    return null; // Not a real currency code.
  }
}

const AMOUNT = String.raw`\$\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?\s?(k)?\b`;
const PAY_RANGE = new RegExp(
  String.raw`${AMOUNT}(?:\s*(?:USD|per hour|an hour|\/\s?h(?:ou)?r))?\s*(?:-|–|—|to|and)\s*${AMOUNT}(.{0,40})`,
  "i",
);

/** Finds a US dollar pay range in the posting's text, such as "$30 - $45 per hour". */
export function payFromText(text: string | null): string | null {
  const match = text?.replace(/\s+/g, " ").match(PAY_RANGE);
  if (!match) return null;
  const read = (whole: string, cents?: string, thousands?: string) =>
    Number(whole.replaceAll(",", "") + (cents ?? "")) * (thousands ? 1000 : 1);
  const max = read(match[4], match[5], match[6]);
  // "$120 - $150K" means both are in thousands.
  const min = read(match[1], match[2], match[3] ?? (Number(match[1]) < 1000 ? match[6] : undefined));
  if (min > max) return null;

  const after = match[7].toLowerCase();
  if (/^\s*(m|mm|b|bn|million|billion)\b/.test(after)) return null;
  if (/month/.test(after) && min >= 1000) return formatPay(min, max, "USD", "month");
  if (/week/.test(after) && min >= 400) return formatPay(min, max, "USD", "week");
  if (min >= 10 && max <= 400) return formatPay(min, max, "USD", "hour");
  // Skips funding rounds, revenue and other sums that aren't a salary.
  if (min >= 20_000 && max <= 2_000_000) return formatPay(min, max, "USD", "year");
  return null;
}

const MONTH_CODES = "janfebmaraprmayjunjulaugsepoctnovdec";

function toDate(year: string, month: string, day: string): string | null {
  const number = MONTH_CODES.indexOf(month.slice(0, 3).toLowerCase()) / 3 + 1;
  const date = `${year}-${String(number).padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isDate(date) ? date : null;
}

/** Reads the day from "2026-12-10T22:19:18Z" or "Thu Dec 10 00:00:00 UTC 2026". */
export function toDay(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const javaDate = value.match(/^[A-Z][a-z]{2} ([A-Z][a-z]{2}) (\d{2}) .* (\d{4})$/);
  if (javaDate) return toDate(javaDate[3], javaDate[1], javaDate[2]);
  const day = value.slice(0, 10);
  return isDate(day) ? day : null;
}

const MAX_DEADLINE_DAYS = 180;

/**
 * Keeps an expiry date only when it looks like a real deadline. Many sites
 * fill it in automatically as 30, 60 or 90 days, or a few months, after posting.
 */
export function realDeadline(
  expires: string | null,
  posted: string | null,
  today: string,
): string | null {
  if (!expires || expires < today || expires > addDays(today, MAX_DEADLINE_DAYS)) return null;
  if (posted) {
    const days = daysBetween(posted, expires);
    const nearest = Math.round(days / 30.4);
    const wholeMonths = nearest >= 1 && Math.abs(days - nearest * 30.4) <= 2;
    if (wholeMonths || days % 30 <= 1) return null;
  }
  return expires;
}

const MONTHS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DEADLINE = new RegExp(
  String.raw`(?:deadline|apply by|complete your application|applications? (?:close|due|must be (?:received|submitted)|will be accepted (?:until|through)))[^.\n]{0,50}?\b(${MONTHS})\.? (\d{1,2})(?:st|nd|rd|th)?,? (20\d\d)`,
  "i",
);

/** Finds a stated deadline, such as "Apply by January 15, 2027". */
export function deadlineFromText(text: string | null, today: string): string | null {
  const match = text?.match(DEADLINE);
  if (!match) return null;
  const day = toDate(match[3], match[1], match[2]);
  return day && day >= today ? day : null;
}

type Address = { city: string | null; region: string | null; country: string | null };

const US = /^(us|usa|united states( of america)?)$/i;

export function formatPlace({ city, region, country }: Address): string | null {
  const parts = [city, region].filter((part): part is string => Boolean(part));
  if (country && !(US.test(country) && parts.length > 0)) {
    parts.push(US.test(country) ? "United States" : country);
  }
  // Sites repeat themselves: "Singapore, Singapore" or "Austin, TX, TX".
  const unique = parts.filter((part, i) => parts.findIndex((p) => p.includes(part)) === i);
  return unique.join(", ") || null;
}

const MAX_PLACES = 3;

/** "Reston, VA,US" and "US, MA - Framingham" become "Reston, VA" and "Framingham, MA". */
function tidyPlace(place: string | null): string {
  const reordered = (place ?? "").replace(/^USA?,? ([A-Z]{2}) ?- ?([^,]+)$/, "$2, $1");
  const parts = reordered.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length > 2 && US.test(parts.at(-1)!)) parts.pop();
  return parts.join(", ");
}

export function formatLocations(places: (string | null)[], remote: boolean): string | null {
  const unique = [...new Set(places.map(tidyPlace).filter((place) => place !== ""))];
  const extra = unique.length - MAX_PLACES;
  const list = unique.slice(0, MAX_PLACES).join("; ") + (extra > 0 ? ` and ${extra} more` : "");
  if (!remote) return list || null;
  if (!list || /remote/i.test(list)) return list || "Remote";
  return `${list} or remote`;
}
