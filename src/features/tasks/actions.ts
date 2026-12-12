"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { type SaveResult, fieldErrors, id as idSchema, taskInput } from "@/lib/validation";

/** Creates a task, or updates one when `id` is given. */
export async function saveTask(id: number | null, input: unknown): Promise<SaveResult> {
  const parsed = taskInput.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  if (id === null) {
    await db.insert(tasks).values(parsed.data);
  } else {
    await db.update(tasks).set(parsed.data).where(eq(tasks.id, idSchema.parse(id)));
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setTaskDone(id: number, done: boolean) {
  await db
    .update(tasks)
    .set({ status: done ? "done" : "todo" })
    .where(eq(tasks.id, idSchema.parse(id)));
  revalidatePath("/", "layout");
}

export async function deleteTask(id: number) {
  await db.delete(tasks).where(eq(tasks.id, idSchema.parse(id)));
  revalidatePath("/", "layout");
}
