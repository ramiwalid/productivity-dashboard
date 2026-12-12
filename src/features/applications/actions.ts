"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { applicationColumns } from "@/db/queries";
import { type Application, applications } from "@/db/schema";
import { saveLogo } from "@/features/job-import/logo";
import { todayLocal } from "@/lib/dates";
import type { ApplicationStatus } from "@/lib/options";
import {
  type FieldErrors,
  type SaveResult,
  applicationInput,
  applicationStatus,
  fieldErrors,
  id as idSchema,
} from "@/lib/validation";

const logoFor = (company: string) => saveLogo({ company, companySite: null, logoUrls: [] });

export async function createApplication(
  input: unknown,
): Promise<{ ok: true; application: Application } | { ok: false; errors: FieldErrors }> {
  const parsed = applicationInput.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const logoId = parsed.data.logoId ?? (await logoFor(parsed.data.company));
  const [application] = await db
    .insert(applications)
    .values({ ...parsed.data, logoId })
    .returning(applicationColumns);
  revalidatePath("/", "layout");
  return { ok: true, application };
}

export async function updateApplication(id: number, input: unknown): Promise<SaveResult> {
  const parsed = applicationInput.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };

  const before = await findApplication(id);
  // A corrected spelling keeps the logo. A different company needs its own.
  const sameCompany = before && isSameName(before.company, parsed.data.company);
  await db
    .update(applications)
    .set({
      ...parsed.data,
      ...(!sameCompany && { logoId: await logoFor(parsed.data.company) }),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(applications.id, idSchema.parse(id)));
  revalidatePath("/", "layout");
  return { ok: true };
}

function isSameName(a: string, b: string): boolean {
  const [left, right] = [a, b].map((name) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));
  return left.startsWith(right) || right.startsWith(left);
}

export async function findApplication(id: number): Promise<Application | undefined> {
  const [application] = await db
    .select(applicationColumns)
    .from(applications)
    .where(eq(applications.id, idSchema.parse(id)));
  return application;
}

/** The posting's text, saved when it was imported. */
export async function getDescription(id: number): Promise<string | null> {
  const [row] = await db
    .select({ description: applications.description })
    .from(applications)
    .where(eq(applications.id, idSchema.parse(id)));
  return row?.description ?? null;
}

export async function setApplicationStatus(id: number, status: ApplicationStatus) {
  const next = applicationStatus.parse(status);
  await db
    .update(applications)
    .set({
      status: next,
      updatedAt: new Date().toISOString(),
      // Moving a card to Applied records the date, unless one is already set.
      ...(next === "applied" && {
        appliedDate: sql`coalesce(${applications.appliedDate}, ${todayLocal()})`,
      }),
    })
    .where(eq(applications.id, idSchema.parse(id)));
  revalidatePath("/", "layout");
}

export async function deleteApplication(id: number) {
  await db.delete(applications).where(eq(applications.id, idSchema.parse(id)));
  revalidatePath("/", "layout");
}
