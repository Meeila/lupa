const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function snapshotFromInputs(args: {
  dailyGrams: number;
  purchaseGrams: number;
  purchasedAt: Date;
  now: Date;
}): { currentGrams: number; runoutDate: Date; daysLeft: number } {
  const { dailyGrams, purchaseGrams, purchasedAt, now } = args;
  const elapsedDays = Math.max(0, (now.getTime() - purchasedAt.getTime()) / MS_PER_DAY);
  const consumed = dailyGrams * elapsedDays;
  const currentGrams = Math.max(0, Math.round(purchaseGrams - consumed));
  const totalDays = purchaseGrams / dailyGrams;
  const runoutDate = new Date(purchasedAt.getTime() + totalDays * MS_PER_DAY);
  const daysLeft = Math.max(0, Math.ceil((runoutDate.getTime() - now.getTime()) / MS_PER_DAY));
  return { currentGrams, runoutDate, daysLeft };
}

export function scheduledTriggerFor(runoutDate: Date, leadDays: number, hour: number): Date {
  const target = new Date(runoutDate.getTime() - leadDays * MS_PER_DAY);
  target.setHours(hour, 0, 0, 0);
  return target;
}
