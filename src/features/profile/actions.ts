"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { profile } from "@/db/schema";
import { type SaveResult, fieldErrors, profileInput } from "@/lib/validation";

export async function saveProfile(input: unknown): Promise<SaveResult> {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  await db
    .insert(profile)
    .values({ id: 1, ...parsed.data })
    .onConflictDoUpdate({ target: profile.id, set: parsed.data });
  revalidatePath("/profile");
  return { ok: true };
}
