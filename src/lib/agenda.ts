import type { Application, Task } from "@/db/schema";
import { addDays } from "./dates";
import { isActive } from "./options";

/** Anything with a date, whether it came from a task or a job application. */
export type AgendaItem = {
  key: string;
  date: string;
  time: string | null;
  title: string;
  detail: string | null;
  /** Finished, or an event that has already happened. */
  done: boolean;
  highPriority: boolean;
} & (
  | { kind: "task"; task: Task }
  | { kind: "application"; application: Application }
);

export function buildAgenda(
  tasks: Task[],
  applications: Application[],
  today: string,
): AgendaItem[] {
  const items: AgendaItem[] = tasks.map((task) => ({
    kind: "task",
    task,
    key: `task-${task.id}`,
    date: task.dueDate,
    time: task.dueTime,
    title: task.title,
    detail: task.context,
    // Events pass on their own; everything else stays open until checked off.
    done: task.status === "done" || (task.type === "event" && task.dueDate < today),
    highPriority: task.priority === "high",
  }));

  for (const application of applications) {
    const shared = {
      kind: "application" as const,
      application,
      done: false,
      highPriority: false,
    };
    // A deadline only matters until you've applied.
    if (application.status === "saved" && application.deadline) {
      items.push({
        ...shared,
        key: `deadline-${application.id}`,
        date: application.deadline,
        time: null,
        title: `Apply to ${application.company}`,
        detail: application.role,
      });
    }
    if (isActive(application.status) && application.nextStepDate) {
      items.push({
        ...shared,
        key: `step-${application.id}`,
        date: application.nextStepDate,
        time: application.nextStepTime,
        title: application.nextStep ?? "Next step",
        detail: `${application.company}, ${application.role}`,
      });
    }
  }

  return items.sort(compareItems);
}

/** By date, then timed items in order, then untimed with high priority first. */
function compareItems(a: AgendaItem, b: AgendaItem): number {
  return (
    a.date.localeCompare(b.date) ||
    (a.time ?? "99:99").localeCompare(b.time ?? "99:99") ||
    Number(b.highPriority) - Number(a.highPriority) ||
    a.title.localeCompare(b.title)
  );
}

export type AgendaGroup = { label: string; items: AgendaItem[] };

/** Splits open items into the non-empty groups shown in lists. */
export function groupOpenItems(items: AgendaItem[], today: string): AgendaGroup[] {
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 6);
  const open = items.filter((item) => !item.done);
  return [
    { label: "Overdue", items: open.filter((i) => i.date < today) },
    { label: "Today", items: open.filter((i) => i.date === today) },
    { label: "Tomorrow", items: open.filter((i) => i.date === tomorrow) },
    { label: "This week", items: open.filter((i) => i.date > tomorrow && i.date <= weekEnd) },
    { label: "Later", items: open.filter((i) => i.date > weekEnd) },
  ].filter((group) => group.items.length > 0);
}
