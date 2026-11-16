import { and, desc, eq, isNull, sum } from "drizzle-orm";
import { db } from "../client";
import {
  purchases,
  stockUpPlans,
  type NewStockUpPlan,
  type Purchase,
  type StockUpPlan,
} from "../schema";

export type ComponentTargets = {
  muscleG: number;
  boneG: number;
  organsG: number;
  liverG: number;
  vegG: number;
  fruitsG: number;
};

export async function createStockUp(args: {
  petId: number;
  targetDays: number;
  dailyGramsSnapshot: number;
  targets: ComponentTargets;
}): Promise<number> {
  const value: NewStockUpPlan = {
    petId: args.petId,
    targetDays: args.targetDays,
    dailyGramsSnapshot: args.dailyGramsSnapshot,
    targetMuscleG: args.targets.muscleG,
    targetBoneG: args.targets.boneG,
    targetOrgansG: args.targets.organsG,
    targetLiverG: args.targets.liverG,
    targetVegG: args.targets.vegG,
    targetFruitsG: args.targets.fruitsG,
  };
  const inserted = await db.insert(stockUpPlans).values(value).returning({ id: stockUpPlans.id });
  return inserted[0].id;
}

export async function getStockUp(id: number): Promise<StockUpPlan | null> {
  const row = await db.select().from(stockUpPlans).where(eq(stockUpPlans.id, id)).limit(1).get();
  return row ?? null;
}

export async function listStockUps(
  petId: number,
  opts: { includeArchived?: boolean } = {},
): Promise<StockUpPlan[]> {
  const where = opts.includeArchived
    ? eq(stockUpPlans.petId, petId)
    : and(eq(stockUpPlans.petId, petId), isNull(stockUpPlans.archivedAt));
  return db.select().from(stockUpPlans).where(where).orderBy(desc(stockUpPlans.createdAt));
}

export async function getStockUpPurchases(stockUpId: number): Promise<Purchase[]> {
  return db
    .select()
    .from(purchases)
    .where(eq(purchases.stockUpId, stockUpId))
    // A trip saved in one go shares a timestamp, so the id settles the order:
    // the last one added is first, here as on the screen it was added from.
    .orderBy(desc(purchases.purchasedAt), desc(purchases.id));
}

export type StockUpTotals = {
  muscleG: number;
  boneG: number;
  organsG: number;
  liverG: number;
  vegG: number;
  fruitsG: number;
};

export async function purchaseTotalsForStockUp(stockUpId: number): Promise<StockUpTotals> {
  const rows = await db
    .select({
      muscleG: sum(purchases.meatG),
      boneG: sum(purchases.boneG),
      organsG: sum(purchases.organsG),
      liverG: sum(purchases.liverG),
      vegG: sum(purchases.vegG),
      fruitsG: sum(purchases.fruitsG),
    })
    .from(purchases)
    .where(eq(purchases.stockUpId, stockUpId));
  const r = rows[0];
  return {
    muscleG: Number(r?.muscleG ?? 0),
    boneG: Number(r?.boneG ?? 0),
    organsG: Number(r?.organsG ?? 0),
    liverG: Number(r?.liverG ?? 0),
    vegG: Number(r?.vegG ?? 0),
    fruitsG: Number(r?.fruitsG ?? 0),
  };
}

export async function markStockUpCompleted(id: number, when: Date = new Date()) {
  await db.update(stockUpPlans).set({ completedAt: when }).where(eq(stockUpPlans.id, id));
}

export async function setStockUpStartedAt(id: number, when: Date | null) {
  await db.update(stockUpPlans).set({ startedAt: when }).where(eq(stockUpPlans.id, id));
}

export async function clearStockUpCompletion(id: number) {
  await db.update(stockUpPlans).set({ completedAt: null }).where(eq(stockUpPlans.id, id));
}

export async function archiveStockUp(id: number) {
  await db.update(stockUpPlans).set({ archivedAt: new Date() }).where(eq(stockUpPlans.id, id));
}

export async function updateStockUpTargets(
  id: number,
  targetDays: number,
  targets: ComponentTargets,
) {
  await db.update(stockUpPlans).set({
    targetDays,
    targetMuscleG: targets.muscleG,
    targetBoneG: targets.boneG,
    targetOrgansG: targets.organsG,
    targetLiverG: targets.liverG,
    targetVegG: targets.vegG,
    targetFruitsG: targets.fruitsG,
  }).where(eq(stockUpPlans.id, id));
}

export async function deleteStockUp(id: number) {
  // Detach purchases first so FK ON DELETE SET NULL semantics are explicit in app code.
  await db.update(purchases).set({ stockUpId: null }).where(eq(purchases.stockUpId, id));
  await db.delete(stockUpPlans).where(eq(stockUpPlans.id, id));
}
