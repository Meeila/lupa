import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "../client";
import { healthLogs, type HealthLog, type NewHealthLog } from "../schema";

export async function listHealthLogs(petId: number, limit = 100): Promise<HealthLog[]> {
  return db
    .select()
    .from(healthLogs)
    .where(eq(healthLogs.petId, petId))
    .orderBy(desc(healthLogs.loggedAt))
    .limit(limit);
}

export async function insertHealthLog(log: NewHealthLog): Promise<number> {
  const inserted = await db.insert(healthLogs).values(log).returning({ id: healthLogs.id });
  return inserted[0].id;
}

export async function recentBristolAverage(petId: number, days = 7): Promise<number | null> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({ bristol: healthLogs.bristol })
    .from(healthLogs)
    .where(and(eq(healthLogs.petId, petId), gte(healthLogs.loggedAt, since)));
  const scores = rows.map((r) => r.bristol).filter((b): b is number => b != null);
  if (!scores.length) return null;
  return scores.reduce((s, n) => s + n, 0) / scores.length;
}
