"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { canvasItems, tasks } from "@/db/schema";
import { addDays, todayLocal } from "@/lib/dates";
import { CanvasError, canvasConfig, fetchPlanner } from "./fetch";
import { planChanges } from "./merge";
import { readPlanner } from "./planner";

const DAYS_BACK = 30;
const DAYS_AHEAD = 365;
const FRESH_MS = 10 * 60_000;

export type SyncResult =
  | { kind: "off" }
  | { kind: "synced"; added: number; updated: number; removed: number; at: number }
  | { kind: "failed"; message: string; needsFixing: boolean };

// Shared by every open tab, so they don't all ask Canvas at once.
const shared = globalThis as { canvasSync?: { running?: Promise<SyncResult>; syncedAt?: number } };
const state = (shared.canvasSync ??= {});

/** Brings tasks up to date with Canvas. Skipped if that just happened, unless `force`. */
export async function syncCanvas(force: boolean): Promise<SyncResult> {
  if (!state.running && !force && state.syncedAt && Date.now() - state.syncedAt < FRESH_MS) {
    return { kind: "synced", added: 0, updated: 0, removed: 0, at: state.syncedAt };
  }
  state.running ??= sync().finally(() => {
    state.running = undefined;
  });
  const result = await state.running;
  if (result.kind === "synced") {
    state.syncedAt = result.at;
    if (result.added + result.updated + result.removed > 0) revalidatePath("/", "layout");
  }
  return result;
}

async function sync(): Promise<SyncResult> {
  try {
    const config = canvasConfig();
    if (!config) return { kind: "off" };

    const today = todayLocal();
    const planner = await fetchPlanner(
      config,
      addDays(today, -DAYS_BACK),
      addDays(today, DAYS_AHEAD),
    );
    const now = new Date();
    const [links, current] = await Promise.all([
      db.select().from(canvasItems),
      db.select({ id: tasks.id, status: tasks.status, notes: tasks.notes, url: tasks.url }).from(tasks),
    ]);
    const { add, adopt, update, remove } = planChanges(
      readPlanner(planner, config.origin, now),
      links,
      current,
      today,
    );

    const writes = [
      ...add.flatMap(({ id, item }) => {
        const { done, ...fields } = item;
        return [
          db
            .insert(tasks)
            .values({ ...fields, priority: "medium", status: done ? "done" : "todo" }),
          db
            .insert(canvasItems)
            .values({ id, taskId: sql`last_insert_rowid()`, synced: item }),
        ];
      }),
      // Your own version is kept as you wrote it, apart from being finished.
      ...adopt.flatMap(({ id, item, taskId }) => [
        db.insert(canvasItems).values({ id, taskId, synced: item }),
        ...(item.done
          ? [db.update(tasks).set({ status: "done" }).where(eq(tasks.id, taskId))]
          : []),
      ]),
      ...update.flatMap(({ link, item, fields }) => [
        db.update(tasks).set(fields).where(eq(tasks.id, link.taskId)),
        db.update(canvasItems).set({ synced: item }).where(eq(canvasItems.id, link.id)),
      ]),
      ...remove.flatMap(({ link, keepTask }) => [
        db.delete(canvasItems).where(eq(canvasItems.id, link.id)),
        ...(keepTask ? [] : [db.delete(tasks).where(eq(tasks.id, link.taskId))]),
      ]),
    ];
    // All or nothing, so a crash can't leave a task without its Canvas link.
    const [first, ...rest] = writes;
    if (first) await db.batch([first, ...rest]);

    return {
      kind: "synced",
      added: add.length,
      updated: adopt.length + update.length,
      removed: remove.length,
      at: now.getTime(),
    };
  } catch (error) {
    if (error instanceof CanvasError) {
      return { kind: "failed", message: error.message, needsFixing: error.needsFixing };
    }
    console.error("Canvas sync failed:", error);
    return { kind: "failed", message: "Canvas items couldn't be saved.", needsFixing: false };
  }
}
