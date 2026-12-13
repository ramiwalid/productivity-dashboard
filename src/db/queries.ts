import "server-only";
import { io } from "next/cache";
import { asc, desc, eq, getTableColumns, isNotNull, sql } from "drizzle-orm";
import { db } from ".";
import { type Application, applications, canvasItems, profile, tasks } from "./schema";
import { buildAgenda } from "@/lib/agenda";
import { todayLocal } from "@/lib/dates";

// Local database reads finish fast enough for Next.js to bake them into the
// static build. `io()` marks each one as work to do fresh on every request.

const { description, ...columns } = getTableColumns(applications);

/** Every column of an application except the long description. */
export const applicationColumns = {
  ...columns,
  hasDescription: sql`${description} is not null`.mapWith(Boolean),
};

export async function getApplications(): Promise<Application[]> {
  await io();
  return db.select(applicationColumns).from(applications).orderBy(desc(applications.updatedAt));
}

export async function getAgenda() {
  await io();
  const today = todayLocal();
  const [allTasks, allApplications] = await Promise.all([
    db
      .select({
        ...getTableColumns(tasks),
        fromCanvas: sql`${canvasItems.id} is not null`.mapWith(Boolean),
      })
      .from(tasks)
      .leftJoin(canvasItems, eq(canvasItems.taskId, tasks.id)),
    getApplications(),
  ]);
  return {
    today,
    items: buildAgenda(allTasks, allApplications, today),
    applications: allApplications,
  };
}

export async function getProfile() {
  await io();
  const [row] = await db.select().from(profile);
  return row;
}

/** Course and project names already in use, for autocomplete. */
export async function getContexts() {
  await io();
  const rows = await db
    .selectDistinct({ context: tasks.context })
    .from(tasks)
    .where(isNotNull(tasks.context))
    .orderBy(asc(tasks.context));
  return rows.flatMap((row) => row.context ?? []);
}
