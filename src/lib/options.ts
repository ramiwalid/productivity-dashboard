// The fixed choices used across forms, filters, validation and the database.

export const TASK_TYPES = {
  assignment: "Assignment",
  exam: "Exam",
  quiz: "Quiz",
  project: "Project",
  deliverable: "Deliverable",
  reading: "Reading",
  event: "Event",
  other: "Other",
} as const;

export const TASK_STATUSES = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
} as const;

export const PRIORITIES = {
  low: "Low",
  medium: "Medium",
  high: "High",
} as const;

export const APPLICATION_TYPES = {
  internship: "Internship",
  co_op: "Co-op",
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
} as const;

export const APPLICATION_STATUSES = {
  saved: "Saved",
  applied: "Applied",
  assessment: "Assessment",
  interviewing: "Interviewing",
  offer: "Offer",
  accepted: "Accepted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
} as const;

export type TaskType = keyof typeof TASK_TYPES;
export type TaskStatus = keyof typeof TASK_STATUSES;
export type Priority = keyof typeof PRIORITIES;
export type ApplicationType = keyof typeof APPLICATION_TYPES;
export type ApplicationStatus = keyof typeof APPLICATION_STATUSES;

/** Statuses still in play, in pipeline order. Everything else is closed. */
export const ACTIVE_STATUSES = [
  "saved",
  "applied",
  "assessment",
  "interviewing",
  "offer",
] as const satisfies readonly ApplicationStatus[];

export function isActive(status: ApplicationStatus): boolean {
  return (ACTIVE_STATUSES as readonly string[]).includes(status);
}

/** Object.keys, typed as the non-empty tuple that Drizzle and Zod enums expect. */
export function keysOf<T extends object>(options: T) {
  return Object.keys(options) as [keyof T & string, ...(keyof T & string)[]];
}
