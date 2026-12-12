import { expect, test } from "vitest";
import type { Application, Task } from "@/db/schema";
import { buildAgenda, groupOpenItems } from "./agenda";

const today = "2026-12-12";

const task = (values: Partial<Task>): Task => ({
  id: 1,
  title: "Task",
  type: "assignment",
  context: null,
  dueDate: today,
  dueTime: null,
  priority: "medium",
  status: "todo",
  url: null,
  notes: null,
  createdAt: "",
  fromCanvas: false,
  ...values,
});

const application = (values: Partial<Application>): Application => ({
  id: 1,
  company: "Acme",
  role: "Engineer",
  type: "internship",
  status: "saved",
  location: null,
  salary: null,
  url: null,
  deadline: null,
  appliedDate: null,
  nextStep: null,
  nextStepDate: null,
  nextStepTime: null,
  notes: null,
  postedDate: null,
  logoId: null,
  hasDescription: false,
  createdAt: "",
  updatedAt: "",
  ...values,
});

test("an application deadline disappears once you've applied", () => {
  const deadline = "2026-12-20";
  const titles = (status: Application["status"]) =>
    buildAgenda([], [application({ status, deadline })], today).map((item) => item.title);
  expect(titles("saved")).toEqual(["Apply to Acme"]);
  expect(titles("applied")).toEqual([]);
});

test("next steps show for active applications only", () => {
  const step = { nextStep: "Onsite", nextStepDate: "2026-12-15" };
  expect(buildAgenda([], [application({ ...step, status: "interviewing" })], today)).toHaveLength(1);
  expect(buildAgenda([], [application({ ...step, status: "rejected" })], today)).toHaveLength(0);
});

test("past events are finished, but past assignments are overdue", () => {
  const items = buildAgenda(
    [
      task({ id: 1, title: "Career fair", type: "event", dueDate: "2026-12-10" }),
      task({ id: 2, title: "Essay", dueDate: "2026-12-10" }),
    ],
    [],
    today,
  );
  const [overdue, ...rest] = groupOpenItems(items, today);
  expect(overdue.label).toBe("Overdue");
  expect(overdue.items.map((item) => item.title)).toEqual(["Essay"]);
  expect(rest).toEqual([]);
});

test("sorts by time, then untimed items by priority", () => {
  const items = buildAgenda(
    [
      task({ id: 1, title: "Untimed" }),
      task({ id: 2, title: "Untimed, high", priority: "high" }),
      task({ id: 3, title: "Evening", dueTime: "18:00" }),
      task({ id: 4, title: "Morning", dueTime: "09:00" }),
    ],
    [],
    today,
  );
  expect(items.map((item) => item.title)).toEqual([
    "Morning",
    "Evening",
    "Untimed, high",
    "Untimed",
  ]);
});

test("groups cover every open item exactly once", () => {
  const dates = ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-18", "2026-12-19"];
  const items = buildAgenda(dates.map((dueDate, id) => task({ id, dueDate })), [], today);
  expect(groupOpenItems(items, today).map((g) => [g.label, g.items.length])).toEqual([
    ["Overdue", 1],
    ["Today", 1],
    ["Tomorrow", 1],
    ["This week", 2],
    ["Later", 1],
  ]);
});
