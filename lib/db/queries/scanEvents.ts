import { desc, gte } from "drizzle-orm";
import { db } from "../client";
import { scanEvents, type NewScanEvent, type ScanEvent } from "../schema";

/** Record one scan attempt. Failures are recorded too — that's the point. */
export async function recordScanEvent(event: Omit<NewScanEvent, "id" | "occurredAt">) {
  await db.insert(scanEvents).values({ ...event, occurredAt: new Date() });
}

/** How many scans since a given moment — the shape a future free tier needs. */
export async function scanCountSince(since: Date): Promise<number> {
  const rows = await db.select().from(scanEvents).where(gte(scanEvents.occurredAt, since));
  return rows.length;
}

export async function listScanEvents(): Promise<ScanEvent[]> {
  return db.select().from(scanEvents).orderBy(desc(scanEvents.occurredAt));
}
