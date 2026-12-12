// Helpers for "YYYY-MM-DD" calendar dates. All arithmetic goes through UTC so
// daylight saving changes can't add or drop a day.

const DAY_MS = 86_400_000;

const toUtc = (date: string) => new Date(`${date}T00:00:00Z`);
const toDate = (value: Date) => value.toISOString().slice(0, 10);

/** The current date in the local timezone. */
export function todayLocal(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function isDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = toUtc(value);
  return !Number.isNaN(parsed.getTime()) && toDate(parsed) === value;
}

export function addDays(date: string, days: number): string {
  return toDate(new Date(toUtc(date).getTime() + days * DAY_MS));
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS);
}

/** The first of the month `months` away from the month containing `date`. */
export function shiftMonth(date: string, months: number): string {
  const [year, month] = date.split("-").map(Number);
  return toDate(new Date(Date.UTC(year, month - 1 + months, 1)));
}

/** The Sunday-first weeks that cover the month containing `date`. */
export function monthWeeks(date: string): string[][] {
  const first = `${date.slice(0, 7)}-01`;
  const next = shiftMonth(date, 1);
  const weeks: string[][] = [];
  let start = addDays(first, -toUtc(first).getUTCDay());
  while (start < next) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)));
    start = addDays(start, 7);
  }
  return weeks;
}

export function formatDate(
  date: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
): string {
  return toUtc(date).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

/** "Today", "Wed", "3 days ago", "Jan 14", or "Jan 14, 2028" in another year. */
export function formatRelative(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  if (days > 1 && days < 7) return formatDate(date, { weekday: "short" });
  if (days < 0 && days > -7) return `${-days} days ago`;
  return date.slice(0, 4) === today.slice(0, 4)
    ? formatDate(date)
    : formatDate(date, { month: "short", day: "numeric", year: "numeric" });
}

/** "14:30" becomes "2:30 PM". */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  return `${hour % 12 || 12}:${minutes} ${hour < 12 ? "AM" : "PM"}`;
}
