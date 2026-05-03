import { eq, sql } from "drizzle-orm";
import { db } from "../client";
import { stockState, type StockState } from "../schema";

export async function getStockState(petId: number): Promise<StockState | null> {
  const row = await db.select().from(stockState).where(eq(stockState.petId, petId)).get();
  return row ?? null;
}

export async function upsertStockState(s: StockState) {
  await db
    .insert(stockState)
    .values(s)
    .onConflictDoUpdate({
      target: stockState.petId,
      set: {
        currentGrams: s.currentGrams,
        lastPurchaseId: s.lastPurchaseId,
        runoutDate: s.runoutDate,
        notifId: s.notifId,
        notifScheduledFor: s.notifScheduledFor,
      },
    });
}

export async function clearStockNotif(petId: number) {
  await db
    .update(stockState)
    .set({ notifId: null, notifScheduledFor: null })
    .where(eq(stockState.petId, petId));
}
