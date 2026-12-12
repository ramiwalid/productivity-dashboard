import { deadlineFromText, jobType, payFromText } from "./details";
import type { JobPosting } from "./types";

export type Json = Record<string, unknown>;

// Pages and APIs can change shape at any time, so every step into their data
// falls back to something empty instead of throwing.
export const object = (value: unknown): Json =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : {};
export const array = (value: unknown): Json[] => (Array.isArray(value) ? value.map(object) : []);
export const parse = (json: string | undefined): Json => {
  try {
    return object(JSON.parse(json ?? ""));
  } catch {
    return {};
  }
};

type Details = Partial<JobPosting> & { employment?: unknown };

/** Fills in what can be worked out from the role and description. */
export function buildPosting({ employment, ...details }: Details, today: string): JobPosting {
  const { role = null, company = null, description = null } = details;
  return {
    type: jobType(role, employment),
    location: null,
    postedDate: null,
    companySite: null,
    logoUrls: [],
    reliable: Boolean(role && company),
    ...details,
    salary: details.salary ?? payFromText(description),
    deadline: details.deadline ?? deadlineFromText(description, today),
    role,
    company,
    description,
  };
}
