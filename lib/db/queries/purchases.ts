import { desc, eq, sum } from "drizzle-orm";
import { db } from "../client";
import { purchases, type NewPurchase, type Purchase } from "../schema";

export async function listPurchases(petId: number): Promise<Purchase[]> {
  return db
    .select()
    .from(purchases)
    .where(eq(purchases.petId, petId))
    .orderBy(desc(purchases.purchasedAt), desc(purchases.id));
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

/**
 * Inserts a whole shopping trip in one statement.
 *
 * One statement is all-or-nothing in SQLite, which is the point: a trip saved
 * row by row can stop half-way, and the retry then doubles the half that made
 * it in.
 */
export async function insertPurchases(rows: NewPurchase[]): Promise<void> {
  if (rows.length === 0) return;
  await db.insert(purchases).values(rows);
}

export async function updatePurchaseRunout(id: number, runoutDate: Date, coversDays: number) {
  await db
    .update(purchases)
    .set({ runoutDate, coversDaysPlanned: coversDays })
    .where(eq(purchases.id, id));
}

export async function getPurchase(id: number): Promise<Purchase | null> {
  const row = await db.select().from(purchases).where(eq(purchases.id, id)).limit(1).get();
  return row ?? null;
}

export type PurchasePatch = Partial<
  Omit<NewPurchase, "id" | "petId" | "purchasedAt"> & { purchasedAt: Date }
>;

export async function updatePurchase(id: number, patch: PurchasePatch) {
  await db.update(purchases).set(patch).where(eq(purchases.id, id));
}

export async function deletePurchase(id: number) {
  await db.delete(purchases).where(eq(purchases.id, id));
}

export type PurchaseTotals = {
  totalG: number;
  meatG: number;
  boneG: number;
  organsG: number;
  liverG: number;
  vegG: number;
  fruitsG: number;
  count: number;
};

export async function purchaseTotalsForPet(petId: number): Promise<PurchaseTotals> {
  const rows = await db
    .select({
      totalG: sum(purchases.grams),
      meatG: sum(purchases.meatG),
      boneG: sum(purchases.boneG),
      organsG: sum(purchases.organsG),
      liverG: sum(purchases.liverG),
      vegG: sum(purchases.vegG),
      fruitsG: sum(purchases.fruitsG),
    })
    .from(purchases)
    .where(eq(purchases.petId, petId));
  const r = rows[0];
  const count = (
    await db.select({ id: purchases.id }).from(purchases).where(eq(purchases.petId, petId))
  ).length;
  return {
    totalG: Number(r?.totalG ?? 0),
    meatG: Number(r?.meatG ?? 0),
    boneG: Number(r?.boneG ?? 0),
    organsG: Number(r?.organsG ?? 0),
    liverG: Number(r?.liverG ?? 0),
    vegG: Number(r?.vegG ?? 0),
    fruitsG: Number(r?.fruitsG ?? 0),
    count,
  };
}
