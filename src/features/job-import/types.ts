import type { ApplicationType } from "@/lib/options";

/** What could be learned about a job. Anything unknown is null. */
export type JobPosting = {
  company: string | null;
  role: string | null;
  type: ApplicationType;
  location: string | null;
  salary: string | null;
  deadline: string | null;
  postedDate: string | null;
  description: string | null;
  /** The employer's own website, used to find a logo. */
  companySite: string | null;
  /** Logo image URLs, best first. */
  logoUrls: string[];
  /**
   * True when the details came from structured data meant for machines. False
   * when they were worked out from a page title or the link, so need a check.
   */
  reliable: boolean;
};
