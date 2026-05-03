import { desc, eq } from "drizzle-orm";
import { db } from "../client";
import { purchases, type NewPurchase, type Purchase } from "../schema";

export async function listPurchases(petId: number): Promise<Purchase[]> {
  return db
    .select()
    .from(purchases)
    .where(eq(purchases.petId, petId))
    .orderBy(desc(purchases.purchasedAt));
}

export async function getLatestPurchase(petId: number): Promise<Purchase | null> {
  const row = await db
    .select()
    .from(purchases)
    .where(eq(purchases.petId, petId))
    .orderBy(desc(purchases.purchasedAt))
    .limit(1)
    .get();
  return row ?? null;
}

export async function insertPurchase(p: NewPurchase): Promise<number> {
  const inserted = await db.insert(purchases).values(p).returning({ id: purchases.id });
  return inserted[0].id;
}

export async function updatePurchaseRunout(id: number, runoutDate: Date, coversDays: number) {
  await db
    .update(purchases)
    .set({ runoutDate, coversDaysPlanned: coversDays })
    .where(eq(purchases.id, id));
}
