import { desc, eq, gte } from "drizzle-orm";
import { db } from "../client";
import { scanEvents, type NewScanEvent, type ScanEvent } from "../schema";

/** Record one scan attempt. Failures are recorded too — that's the point. */
export async function recordScanEvent(
  event: Omit<NewScanEvent, "id" | "occurredAt">,
): Promise<number> {
  const rows = await db
    .insert(scanEvents)
    .values({ ...event, occurredAt: new Date() })
    .returning({ id: scanEvents.id });
  return rows[0].id;
}

/** Mark one recorded result as the one the user applied. */
export async function markScanChosen(id: number) {
  await db.update(scanEvents).set({ chosen: true }).where(eq(scanEvents.id, id));
}

/** How many scans since a given moment — the shape a future free tier needs. */
export async function scanCountSince(since: Date): Promise<number> {
  const rows = await db.select().from(scanEvents).where(gte(scanEvents.occurredAt, since));
  return rows.length;
}

export async function listScanEvents(): Promise<ScanEvent[]> {
  return db.select().from(scanEvents).orderBy(desc(scanEvents.occurredAt));
}
