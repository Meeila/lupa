import { getLatestPurchase, updatePurchaseRunout } from "../db/queries/purchases";
import { listPausedDays } from "../db/queries/pauses";
import { getPet } from "../db/queries/pets";
import { getSettings } from "../db/queries/settings";
import { getStockState, upsertStockState } from "../db/queries/stock";
import { cancelStockNotif, scheduleStockNotif } from "../notifications/scheduler";
import { calculateBarf, parseCompositionOverride } from "./barf";
import { scheduledTriggerFor, snapshotFromInputs } from "./runout";

export { scheduledTriggerFor, snapshotFromInputs } from "./runout";

export type StockSnapshot = {
  petId: number;
  dailyGrams: number;
  currentGrams: number;
  runoutDate: Date | null;
  daysLeft: number | null;
};

export async function recomputeStock(petId: number, now: Date = new Date()): Promise<StockSnapshot> {
  const pet = await getPet(petId);
  if (!pet) throw new Error(`pet ${petId} not found`);

  const calc = calculateBarf({
    species: pet.species,
    weightG: pet.weightG,
    birthdate: pet.birthdate,
    activityLevel: pet.activityLevel,
    weightGoal: pet.weightGoal,
    targetWeightG: pet.targetWeightG,
    feedsBones: pet.profile.feedsBones,
    hasVeggies: pet.profile.hasVeggies,
    override: pet.profile.dailyGramsOverride,
    percentOverride: pet.profile.percentOverride,
    compositionOverride: parseCompositionOverride(pet.profile.compositionOverride),
    now,
  });
  const dailyGrams = calc.dailyGrams;

  const lastPurchase = await getLatestPurchase(petId);
  const existing = await getStockState(petId);

  if (pet.archivedAt) {
    if (existing?.notifId) await cancelStockNotif(existing.notifId);
    await upsertStockState({
      petId,
      currentGrams: 0,
      lastPurchaseId: lastPurchase?.id ?? null,
      runoutDate: null,
      notifId: null,
      notifScheduledFor: null,
    });
    return { petId, dailyGrams, currentGrams: 0, runoutDate: null, daysLeft: null };
  }

  let currentGrams = 0;
  let runoutDate: Date | null = null;
  let daysLeft: number | null = null;
  if (lastPurchase) {
    const snap = snapshotFromInputs({
      dailyGrams,
      purchaseGrams: lastPurchase.grams,
      purchasedAt: lastPurchase.purchasedAt,
      now,
      // Days on hold push the run-out — and with it the reminder — later.
      paused: await listPausedDays(petId),
    });
    currentGrams = snap.currentGrams;
    runoutDate = snap.runoutDate;
    daysLeft = snap.daysLeft;
    const totalDays = lastPurchase.grams / dailyGrams;
    await updatePurchaseRunout(lastPurchase.id, runoutDate, totalDays);
  }

  if (existing?.notifId) await cancelStockNotif(existing.notifId);

  let notifId: string | null = null;
  let notifScheduledFor: Date | null = null;
  if (runoutDate) {
    const settings = await getSettings();
    // notifLeadDays < 0 means the reminder is disabled (see Profile screen).
    if (settings.notifLeadDays >= 0) {
      const target = scheduledTriggerFor(runoutDate, settings.notifLeadDays, settings.notifHour);
      if (target.getTime() > now.getTime()) {
        notifId = await scheduleStockNotif(petId, pet.name, runoutDate, target);
        // Null when notifications are off: record no reminder rather than one
        // that was never set.
        notifScheduledFor = notifId ? target : null;
      }
    }
  }

  const snapshot: StockSnapshot = {
    petId,
    dailyGrams,
    currentGrams,
    runoutDate,
    daysLeft,
  };

  await upsertStockState({
    petId,
    currentGrams,
    lastPurchaseId: lastPurchase?.id ?? null,
    runoutDate,
    notifId,
    notifScheduledFor,
  });

  return snapshot;
}

export async function recomputeAllPets(petIds: number[]): Promise<StockSnapshot[]> {
  return Promise.all(petIds.map((id) => recomputeStock(id)));
}
