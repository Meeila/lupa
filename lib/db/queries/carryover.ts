import { eq } from "drizzle-orm";
import { db } from "../client";
import { carryover } from "../schema";
import { ZERO_CARRYOVER, type Carryover } from "../../domain/carryover";

/** The correction waiting for this pet's next plan, or zeros when there is none. */
export async function getCarryover(petId: number): Promise<Carryover> {
  const row = await db.select().from(carryover).where(eq(carryover.petId, petId)).get();
  if (!row) return { ...ZERO_CARRYOVER };
  return {
    muscleG: row.muscleG,
    boneG: row.boneG,
    organsG: row.organsG,
    liverG: row.liverG,
    vegG: row.vegG,
    fruitsG: row.fruitsG,
  };
}

export async function setCarryover(petId: number, value: Carryover): Promise<void> {
  await db
    .insert(carryover)
    .values({ petId, ...value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: carryover.petId,
      set: { ...value, updatedAt: new Date() },
    });
}

/** Called once a new plan has absorbed the correction. */
export async function clearCarryover(petId: number): Promise<void> {
  await db.delete(carryover).where(eq(carryover.petId, petId));
}
