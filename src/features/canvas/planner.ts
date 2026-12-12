import { z } from "zod";
import { todayLocal } from "@/lib/dates";
import type { TaskType } from "@/lib/options";

/** A Canvas item in this app's terms, and exactly what's remembered between syncs. */
export type CanvasTask = {
  title: string;
  type: TaskType;
  context: string | null;
  dueDate: string;
  dueTime: string | null;
  url: string | null;
  /** Handed in, graded or over, as far as Canvas knows. */
  done: boolean;
};

const flag = z.boolean().nullish();

/** The parts of Canvas's planner items that are used here. */
const plannerItem = z.object({
  plannable_type: z.string(),
  plannable_id: z.union([z.number(), z.string()]),
  plannable_date: z.string(),
  html_url: z.string().nullish(),
  context_name: z.string().nullish(),
  plannable: z.object({ title: z.string().nullish(), all_day: flag }),
  planner_override: z.object({ marked_complete: flag }).nullish(),
  submissions: z
    .union([
      z.object({
        submitted: flag,
        graded: flag,
        excused: flag,
        missing: flag,
        redo_request: flag,
      }),
      z.literal(false),
    ])
    .nullish(),
});
type PlannerItem = z.infer<typeof plannerItem>;

/** Turns Canvas's planner into tasks by id. Announcements and unreadable items are left out. */
export function readPlanner(items: unknown[], origin: string, now: Date): Map<string, CanvasTask> {
  const tasks = new Map<string, CanvasTask>();
  for (const raw of items) {
    const parsed = plannerItem.safeParse(raw);
    if (!parsed.success) continue;
    const item = parsed.data;
    const due = new Date(item.plannable_date);
    const title = item.plannable.title?.trim();
    if (item.plannable_type === "announcement" || !title || Number.isNaN(due.getTime())) continue;

    tasks.set(`${item.plannable_type}-${item.plannable_id}`, {
      title: title.slice(0, 200),
      type: taskType(item.plannable_type, title),
      context: courseName(item.context_name),
      dueDate: todayLocal(due),
      dueTime: item.plannable.all_day ? null : localTime(due),
      url: pageUrl(item.html_url, origin),
      done: isDone(item, due, now),
    });
  }
  return tasks;
}

function isDone({ planner_override, submissions }: PlannerItem, due: Date, now: Date): boolean {
  if (planner_override?.marked_complete) return true;
  const { submitted, graded, excused, missing, redo_request } = submissions || {};
  if (excused) return true;
  if (redo_request || (missing && !submitted)) return false;
  // Canvas marks late work as missing. If it hasn't, there was nothing to hand
  // in online, like a demo or a paper exam, so it's simply over.
  return Boolean(submitted || graded) || due < now;
}

function taskType(kind: string, title: string): TaskType {
  if (kind === "calendar_event") return "event";
  if (/\b(practice|review|prep)\b/i.test(title)) return "assignment";
  if (/\b(exam|midterm|final)\b(?!\s+(project|demo|report|paper|draft|reflection))/i.test(title)) {
    return "exam";
  }
  if (kind === "quiz" || /\bquiz\b/i.test(title)) return "quiz";
  if (/\b(project|milestone|demo|capstone)\b/i.test(title)) return "project";
  if (kind === "wiki_page" || /\breadings?\b/i.test(title)) return "reading";
  if (kind === "planner_note") return "other";
  return "assignment";
}

/**
 * Shortens registrar names: "FA26-CS351009 Introduction to Cybersecurity" and
 * "FA26-CS375-Smith-MC" become "CS 351" and "CS 375".
 */
export function courseName(name: string | null | undefined): string | null {
  const text = name?.trim().replace(/^(fa|sp|su|wi)\d{2}\s*-\s*/i, "");
  if (!text) return null;
  const code = text.match(/^([A-Z]{2,4})\s?(\d{3}[A-Z]?)(?![a-z])/);
  return code ? `${code[1]} ${code[2]}` : text.slice(0, 200);
}

function localTime(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** The item's page. Canvas links to your submission instead once there is one. */
export function pageUrl(link: string | null | undefined, origin?: string): string | null {
  if (!link || !URL.canParse(link, origin)) return null;
  const url = new URL(link, origin);
  url.pathname = url.pathname.replace(/\/submissions\/\d+$/, "");
  url.search = url.hash = "";
  return url.protocol === "https:" ? url.href : null;
}
