import { eq } from "drizzle-orm";
import { db } from "../client";
import { settings, type Settings } from "../schema";

const SINGLETON_ID = 1;

export async function getSettings(): Promise<Settings> {
  const row = await db.select().from(settings).where(eq(settings.id, SINGLETON_ID)).get();
  if (row) return row;
  await db.insert(settings).values({ id: SINGLETON_ID }).onConflictDoNothing();
  const seeded = await db.select().from(settings).where(eq(settings.id, SINGLETON_ID)).get();
  return seeded!;
}

export async function updateSettings(patch: Partial<Settings>) {
  await db.update(settings).set(patch).where(eq(settings.id, SINGLETON_ID));
}
