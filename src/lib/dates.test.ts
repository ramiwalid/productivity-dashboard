import { describe, expect, test } from "vitest";
import {
  addDays,
  daysBetween,
  formatRelative,
  formatTime,
  isDate,
  monthWeeks,
  shiftMonth,
  todayLocal,
} from "./dates";

test("todayLocal uses the local calendar day, even late at night", () => {
  expect(todayLocal(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
});

test("isDate rejects dates that don't exist", () => {
  expect(isDate("2028-02-29")).toBe(true);
  expect(isDate("2026-02-29")).toBe(false);
  expect(isDate("2026-13-01")).toBe(false);
  expect(isDate("nope")).toBe(false);
  expect(isDate(null)).toBe(false);
});

test("day math crosses months, years and daylight saving changes", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
  expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2);
});

test("shiftMonth lands on the first, across years", () => {
  expect(shiftMonth("2026-12-31", 1)).toBe("2027-01-01");
  expect(shiftMonth("2027-01-31", -1)).toBe("2026-12-01");
});

describe("monthWeeks", () => {
  test("pads to whole Sunday-first weeks", () => {
    const weeks = monthWeeks("2026-12-12");
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe("2026-11-29");
    expect(weeks[4][6]).toBe("2027-01-02");
  });

  test("handles months needing four or six weeks", () => {
    expect(monthWeeks("2026-02-01")).toHaveLength(4);
    expect(monthWeeks("2026-08-01")).toHaveLength(6);
  });
});

test("formatRelative", () => {
  const today = "2026-12-12";
  expect(formatRelative("2026-12-12", today)).toBe("Today");
  expect(formatRelative("2026-12-13", today)).toBe("Tomorrow");
  expect(formatRelative("2026-12-11", today)).toBe("Yesterday");
  expect(formatRelative("2026-12-16", today)).toBe("Wed");
  expect(formatRelative("2026-12-09", today)).toBe("3 days ago");
  expect(formatRelative("2026-12-19", today)).toBe("Dec 19");
  expect(formatRelative("2027-01-04", today)).toBe("Jan 4, 2027");
});

test("formatTime", () => {
  expect(formatTime("00:05")).toBe("12:05 AM");
  expect(formatTime("12:00")).toBe("12:00 PM");
  expect(formatTime("23:59")).toBe("11:59 PM");
});
