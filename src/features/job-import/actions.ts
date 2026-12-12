"use server";

import { db } from "@/db";
import { applications } from "@/db/schema";
import { todayLocal } from "@/lib/dates";
import type { ApplicationType } from "@/lib/options";
import { cleanJobUrl } from "./links";
import { saveLogo } from "./logo";
import { lookUpJob } from "./look-up";

/** What an imported posting fills in on the application form. */
export type ApplicationDraft = {
  company: string;
  role: string;
  type: ApplicationType;
  status: "saved" | "applied";
  url: string;
  location: string | null;
  salary: string | null;
  deadline: string | null;
  appliedDate: string | null;
  description: string | null;
  postedDate: string | null;
  logoId: string | null;
};

export type ReadResult =
  | { kind: "invalid" }
  /** The site is limiting requests. The same link may well work in a moment. */
  | { kind: "busy" }
  | { kind: "duplicate"; id: number }
  /** `complete` means it can be saved as is. Otherwise the person should check it. */
  | { kind: "draft"; draft: ApplicationDraft; complete: boolean };

/** Reads the job behind a link. Nothing is added to your applications yet. */
export async function readPosting(
  link: string,
  status: "saved" | "applied",
): Promise<ReadResult> {
  const url = cleanJobUrl(String(link).slice(0, 2000));
  if (!url) return { kind: "invalid" };

  const saved = await db.select({ id: applications.id, url: applications.url }).from(applications);
  const match = saved.find((row) => row.url && cleanJobUrl(row.url)?.href === url.href);
  if (match) return { kind: "duplicate", id: match.id };

  const job = await lookUpJob(url);
  if (job === "busy") return { kind: "busy" };
  return {
    kind: "draft",
    complete: job?.reliable ?? false,
    draft: {
      company: clip(job?.company) ?? "",
      role: clip(job?.role) ?? "",
      type: job?.type ?? "internship",
      status: status === "applied" ? "applied" : "saved",
      url: url.href,
      location: clip(job?.location),
      salary: clip(job?.salary),
      deadline: job?.deadline ?? null,
      appliedDate: status === "applied" ? todayLocal() : null,
      description: job?.description ?? null,
      postedDate: job?.postedDate ?? null,
      logoId: job && (await saveLogo(job)),
    },
  };
}

/** Short text fields hold up to 200 characters. */
function clip(text: string | null | undefined): string | null {
  if (!text || text.length <= 200) return text || null;
  return `${text.slice(0, 199).trimEnd()}…`;
}
