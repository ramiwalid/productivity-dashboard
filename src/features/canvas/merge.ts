import type { Task } from "@/db/schema";
import { type CanvasTask, pageUrl } from "./planner";

/** What a Canvas item looked like last time, and the task it became. */
export type CanvasLink = { id: string; taskId: number; synced: CanvasTask };

type TaskFields = Partial<Omit<CanvasTask, "done"> & Pick<Task, "status">>;

export type Changes = {
  add: { id: string; item: CanvasTask }[];
  /** Items you had already added yourself, with a link to the same Canvas page. */
  adopt: { id: string; item: CanvasTask; taskId: number }[];
  update: { link: CanvasLink; item: CanvasTask; fields: TaskFields }[];
  remove: { link: CanvasLink; keepTask: boolean }[];
};

/**
 * Works out what to change so the tasks match Canvas. Only what changed in
 * Canvas since the last sync is applied, so anything you've edited or checked
 * off yourself stays that way.
 */
export function planChanges(
  items: Map<string, CanvasTask>,
  links: CanvasLink[],
  tasks: Pick<Task, "id" | "status" | "notes" | "url">[],
  today: string,
): Changes {
  const changes: Changes = { add: [], adopt: [], update: [], remove: [] };
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const linked = new Set(links.map((link) => link.taskId));
  // Open tasks first, in case there's more than one for the same page.
  const unlinked = tasks
    .filter((task) => task.url && !linked.has(task.id))
    .sort((a, b) => Number(a.status === "done") - Number(b.status === "done"));
  const linkById = new Map(links.map((link) => [link.id, link]));

  for (const [id, item] of items) {
    const link = linkById.get(id);
    if (!link) {
      const own = item.url && unlinked.find((task) => pageUrl(task.url) === item.url);
      if (own) changes.adopt.push({ id, item, taskId: own.id });
      else changes.add.push({ id, item });
    } else if (taskById.has(link.taskId)) {
      const fields = changedFields(link.synced, item);
      if (Object.keys(fields).length > 0) changes.update.push({ link, item, fields });
    }
    // Otherwise you deleted the task, so it stays gone.
  }

  for (const link of links) {
    const task = taskById.get(link.taskId);
    // Past work also drops out of Canvas's planner, so only upcoming items
    // that disappear were really taken down.
    const upcoming = link.synced.dueDate > today && !link.synced.done;
    if (items.has(link.id) || !task || task.status === "done" || !upcoming) continue;
    changes.remove.push({ link, keepTask: task.notes !== null });
  }
  return changes;
}

function changedFields(before: CanvasTask, after: CanvasTask): TaskFields {
  const { done: wasDone, ...old } = before;
  const { done, ...fresh } = after;
  const keys = Object.keys(fresh) as (keyof typeof fresh)[];
  return {
    ...Object.fromEntries(
      keys.filter((key) => fresh[key] !== old[key]).map((key) => [key, fresh[key]]),
    ),
    ...(done !== wasDone && { status: done ? "done" : "todo" }),
  };
}
