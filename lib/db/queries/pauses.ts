import { and, eq, inArray } from "drizzle-orm";
import { db } from "../client";
import { dietPauses } from "../schema";
import type { PausedDays } from "../../domain/pauses";

/** Every day this pet's diet is on hold, as local dates ("2026-11-21"). */
export async function listPausedDays(petId: number): Promise<PausedDays> {
  const rows = await db.select({ day: dietPauses.day }).from(dietPauses).where(eq(dietPauses.petId, petId));
  return new Set(rows.map((r) => r.day));
}

/** Pausing a day twice is not an error — the second is simply ignored. */
export async function pauseDays(petId: number, days: string[]): Promise<void> {
  if (days.length === 0) return;
  await db
    .insert(dietPauses)
    .values(days.map((day) => ({ petId, day })))
    .onConflictDoNothing();
}

export async function resumeDays(petId: number, days: string[]): Promise<void> {
  if (days.length === 0) return;
  await db.delete(dietPauses).where(and(eq(dietPauses.petId, petId), inArray(dietPauses.day, days)));
}
