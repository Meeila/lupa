import { afterFeedingTime, feedingTimeBetween, NO_PAUSES, type PausedDays } from "./pauses";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Where a purchase stands now: what is left of it, and when it runs out.
 *
 * Paused days eat nothing, so they are taken out of the time that has passed
 * and the run-out moves later by as many days as are paused before it.
 */
export function snapshotFromInputs(args: {
  dailyGrams: number;
  purchaseGrams: number;
  purchasedAt: Date;
  now: Date;
  paused?: PausedDays;
}): { currentGrams: number; runoutDate: Date; daysLeft: number } {
  const { dailyGrams, purchaseGrams, purchasedAt, now, paused = NO_PAUSES } = args;
  const fedMs = feedingTimeBetween(purchasedAt, now, paused);
  const consumed = (dailyGrams * fedMs) / MS_PER_DAY;
  const currentGrams = Math.max(0, Math.round(purchaseGrams - consumed));
  const totalMs = (purchaseGrams / dailyGrams) * MS_PER_DAY;
  const runoutDate = afterFeedingTime(purchasedAt, totalMs, paused);
  // Days of food, not days on the calendar: a week away adds nothing to this.
  const daysLeft = Math.max(0, Math.ceil((totalMs - fedMs) / MS_PER_DAY));
  return { currentGrams, runoutDate, daysLeft };
}

export function scheduledTriggerFor(runoutDate: Date, leadDays: number, hour: number): Date {
  const target = new Date(runoutDate.getTime() - leadDays * MS_PER_DAY);
  target.setHours(hour, 0, 0, 0);
  return target;
}
