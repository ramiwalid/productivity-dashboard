import { z } from "zod";
import { isDate } from "./dates";
import {
  APPLICATION_STATUSES,
  APPLICATION_TYPES,
  PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  keysOf,
} from "./options";

const requiredText = (message: string) =>
  z.string().trim().min(1, message).max(200, "Keep this under 200 characters");

/** Trims, and turns an empty or missing field into null. */
const optional = <T extends z.ZodType<string, string>>(schema: T) =>
  z
    .string()
    .nullish()
    .transform((value) => value?.trim() || null)
    .pipe(schema.nullable());

const shortText = optional(z.string().max(200, "Keep this under 200 characters"));
const notes = optional(z.string().max(10_000, "Keep notes under 10,000 characters"));
const date = z.string().refine(isDate, "Enter a valid date");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time");

// Links are rendered as hrefs, so only http(s) is allowed. "example.com" works too.
const url = z
  .string()
  .trim()
  .transform((value) => {
    if (!value) return null;
    return /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  })
  .pipe(
    z
      .url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Enter a valid web link" })
      .max(2000, "This link is too long")
      .nullable(),
  );

export const id = z.number().int().positive();

export const taskInput = z.object({
  title: requiredText("Add a title"),
  type: z.enum(keysOf(TASK_TYPES)),
  context: shortText,
  dueDate: date,
  dueTime: optional(time),
  priority: z.enum(keysOf(PRIORITIES)),
  status: z.enum(keysOf(TASK_STATUSES)),
  url,
  notes,
});

export const applicationStatus = z.enum(keysOf(APPLICATION_STATUSES));

export const applicationInput = z
  .object({
    company: requiredText("Add a company"),
    role: requiredText("Add a role"),
    type: z.enum(keysOf(APPLICATION_TYPES)),
    status: applicationStatus,
    location: shortText,
    salary: shortText,
    url,
    deadline: optional(date),
    appliedDate: optional(date),
    nextStep: shortText,
    nextStepDate: optional(date),
    nextStepTime: optional(time),
    notes,
    // Filled in when a posting is imported. Left out, and so left alone, by edits.
    description: z.string().max(20_000).nullish(),
    postedDate: optional(date).optional(),
    logoId: optional(z.string().regex(/^[0-9a-f]{32}$/)).optional(),
  })
  // Without a date, a next step would never show up on the calendar.
  .refine((value) => value.nextStepDate || !(value.nextStep || value.nextStepTime), {
    path: ["nextStepDate"],
    message: "Add a date so this shows on your calendar",
  });

export const profileInput = z.object({
  name: shortText,
  email: optional(z.email("Enter a valid email address")),
  phone: shortText,
  location: shortText,
  school: shortText,
  major: shortText,
  graduation: shortText,
  linkedin: url,
  github: url,
  website: url,
});

export type FieldErrors = Record<string, string>;
export type SaveResult = { ok: true } | { ok: false; errors: FieldErrors };

/** The first message for each invalid field. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    errors[String(issue.path[0] ?? "form")] ??= issue.message;
  }
  return errors;
}
