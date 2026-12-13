import { sql } from "drizzle-orm";
import { blob, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { CanvasTask } from "../features/canvas/planner";
import {
  APPLICATION_STATUSES,
  APPLICATION_TYPES,
  PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  keysOf,
} from "../lib/options";

// Calendar dates are "YYYY-MM-DD" and times "HH:MM", both in your local time.
// Storing them as text means a due date never shifts with the timezone.

const timestamp = (name: string) =>
  text(name).notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`);

export const tasks = sqliteTable(
  "tasks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    type: text("type", { enum: keysOf(TASK_TYPES) }).notNull(),
    /** The course, client or project this belongs to. */
    context: text("context"),
    dueDate: text("due_date").notNull(),
    dueTime: text("due_time"),
    priority: text("priority", { enum: keysOf(PRIORITIES) }).notNull(),
    status: text("status", { enum: keysOf(TASK_STATUSES) }).notNull(),
    url: text("url"),
    notes: text("notes"),
    createdAt: timestamp("created_at"),
  },
  (table) => [index("tasks_due_date_idx").on(table.dueDate)],
);

export const applications = sqliteTable("applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  company: text("company").notNull(),
  role: text("role").notNull(),
  type: text("type", { enum: keysOf(APPLICATION_TYPES) }).notNull(),
  status: text("status", { enum: keysOf(APPLICATION_STATUSES) }).notNull(),
  location: text("location"),
  salary: text("salary"),
  url: text("url"),
  /** Last day to apply. */
  deadline: text("deadline"),
  appliedDate: text("applied_date"),
  nextStep: text("next_step"),
  nextStepDate: text("next_step_date"),
  nextStepTime: text("next_step_time"),
  notes: text("notes"),
  /** The posting's own text, kept because postings get taken down. */
  description: text("description"),
  postedDate: text("posted_date"),
  logoId: text("logo_id"),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

/** Company logos, stored once each and named by a hash of their contents. */
export const logos = sqliteTable("logos", {
  id: text("id").primaryKey(),
  data: blob("data", { mode: "buffer" }).notNull(),
});

/**
 * Which task each Canvas item became, and how the item looked at the last sync.
 * A row whose task is gone means you deleted it, so it isn't added again.
 */
export const canvasItems = sqliteTable("canvas_items", {
  id: text("id").primaryKey(),
  taskId: integer("task_id").notNull(),
  synced: text("synced", { mode: "json" }).$type<CanvasTask>().notNull(),
});

/** The Canvas login from the Profile page. One row at most. */
export const canvasAccount = sqliteTable("canvas_account", {
  id: integer("id").primaryKey(),
  origin: text("origin").notNull(),
  /** Empty after disconnecting, which also switches off a token in .env. */
  token: text("token"),
  name: text("name"),
});

/** Details about you. One row at most. */
export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  name: text("name"),
  email: text("email"),
  phone: text("phone"),
  location: text("location"),
  school: text("school"),
  major: text("major"),
  graduation: text("graduation"),
  linkedin: text("linkedin"),
  github: text("github"),
  website: text("website"),
});

export type Profile = typeof profile.$inferSelect;
export type Task = typeof tasks.$inferSelect & { fromCanvas: boolean };
/** Descriptions are long, so they're loaded only when someone opens one. */
export type Application = Omit<typeof applications.$inferSelect, "description"> & {
  hasDescription: boolean;
};
