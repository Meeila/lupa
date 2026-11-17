import type { Breakdown } from "./barf";
import type { StockUpPlan } from "../db/schema";
import colors from "../ui/colors";
import { feedingDays, feedingDaysBetween, isPaused, NO_PAUSES, type PausedDays } from "./pauses";

/** Shape mirrors the totals returned by purchaseTotalsForStockUp — kept local to avoid a DB import. */
export type StockUpTotals = {
  muscleG: number;
  boneG: number;
  organsG: number;
  liverG: number;
  vegG: number;
  fruitsG: number;
};

export type Targets = {
  muscleG: number;
  boneG: number;
  organsG: number;
  liverG: number;
  vegG: number;
  fruitsG: number;
};

export type RowKey = keyof Targets;

export const ROW_ORDER: RowKey[] = [
  "muscleG",
  "boneG",
  "organsG",
  "liverG",
  "fruitsG",
  "vegG",
];

export const ROW_LABEL: Record<RowKey, string> = {
  muscleG: "Muscle meat",
  boneG: "Bones",
  organsG: "Organs (other)",
  liverG: "Liver",
  vegG: "Vegetables",
  fruitsG: "Fruits",
};

export const ROW_COLOR: Record<RowKey, string> = {
  muscleG: colors.brand,
  boneG: colors.muted,
  organsG: colors.warn,
  liverG: "#9a3412",
  vegG: colors.good,
  fruitsG: "#ec4899",
};

/**
 * Multiply each composition fraction by `dailyGrams × days` and round each
 * component independently. The sum may differ from `dailyGrams × days` by ±1g
 * per component due to rounding — acceptable since targets are coarse.
 */
export function computeTargets(
  dailyGrams: number,
  days: number,
  ratios: Breakdown,
): Targets {
  const total = dailyGrams * days;
  return {
    muscleG: Math.round(total * ratios.muscle),
    boneG: Math.round(total * ratios.bone),
    organsG: Math.round(total * ratios.organs),
    liverG: Math.round(total * ratios.liver),
    vegG: Math.round(total * ratios.veg),
    fruitsG: Math.round(total * ratios.fruits),
  };
}

export type PlanProgress = {
  totals: StockUpTotals;
  completedRows: Record<RowKey, boolean>;
  /** True when every non-zero target has been met. Zero targets count as met. */
  complete: boolean;
};

const MS_PER_DAY = 86_400_000;

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export type PlanSchedule = {
  status: "scheduled" | "active" | "ended";
  /** Whole days until the start date arrives; >0 only while scheduled. */
  daysUntilStart: number;
  /** 1..targetDays once active; 0 while scheduled. */
  dayNumber: number;
  /** targetDays while scheduled; counts down when active; 0 when ended. */
  daysLeft: number;
  /** True when today is on hold: nothing is eaten, and nothing counts down. */
  pausedToday: boolean;
};

/**
 * Where a plan sits relative to today. A plan whose start day hasn't arrived
 * still has all its days ahead — a 10-day plan starting July 26 reads as 10
 * days left, not as 10 minus the wait.
 *
 * A plan is a number of days fed, not a stretch of the calendar: days on hold
 * are not counted, so a ten-day plan paused for a week ends a week later with
 * the same ten portions eaten.
 */
export function planSchedule(
  startedAt: Date,
  targetDays: number,
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): PlanSchedule {
  const pausedToday = isPaused(now, paused);
  // Rounding absorbs DST-shortened days.
  const sinceStart = Math.round(
    (startOfDay(now).getTime() - startOfDay(startedAt).getTime()) / MS_PER_DAY,
  );
  if (sinceStart < 0) {
    return { status: "scheduled", daysUntilStart: -sinceStart, dayNumber: 0, daysLeft: targetDays, pausedToday };
  }
  // Days fed before today — today's own portion is still ahead.
  const fed = feedingDaysBetween(startedAt, now, paused);
  if (fed < targetDays) {
    return {
      status: "active",
      daysUntilStart: 0,
      dayNumber: fed + 1,
      daysLeft: targetDays - fed,
      pausedToday,
    };
  }
  return { status: "ended", daysUntilStart: 0, dayNumber: targetDays, daysLeft: 0, pausedToday };
}

/**
 * The days a plan still covers on a calendar: from its start day (or today, once
 * underway) through its final day. The span always holds `daysLeft` days, so the
 * highlighted stretch matches the number on screen.
 *
 * With days on hold the span is longer than `daysLeft`: it runs to the last
 * day fed, and the paused days sit inside it. `planDays` lists the fed ones.
 */
export function planWindow(
  startedAt: Date,
  targetDays: number,
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): { from: Date; to: Date } | null {
  const days = planDays(startedAt, targetDays, now, paused);
  if (days.length === 0) return null;
  const sched = planSchedule(startedAt, targetDays, now, paused);
  return {
    from: sched.status === "scheduled" ? startOfDay(startedAt) : startOfDay(now),
    to: days[days.length - 1],
  };
}

/** The days a plan still has to feed, one by one, stepping over any on hold. */
export function planDays(
  startedAt: Date,
  targetDays: number,
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): Date[] {
  const sched = planSchedule(startedAt, targetDays, now, paused);
  if (sched.daysLeft <= 0) return [];
  const from = sched.status === "scheduled" ? startOfDay(startedAt) : startOfDay(now);
  return feedingDays(from, sched.daysLeft, paused);
}

/** A plan's full span, start to last day — unlike planWindow, which only returns what's left. */
export function planRange(
  startedAt: Date,
  targetDays: number,
  paused: PausedDays = NO_PAUSES,
): { from: Date; to: Date } {
  const from = startOfDay(startedAt);
  const days = feedingDays(from, Math.max(1, targetDays), paused);
  return { from, to: days[days.length - 1] ?? from };
}

/**
 * The days a plan can actually feed, given what's been bought — `planWindow`
 * narrowed to the food on hand. A plan stocked halfway covers half its window;
 * an empty one covers nothing, so the calendar never promises meals that
 * haven't been purchased.
 */
/**
 * Days of food actually in the house, counting from today.
 *
 * Derived from what was bought, not from where the calendar is: a plan with
 * nothing purchased leaves zero days regardless of how much of its window is
 * still ahead. The counter on the Today screen and the filled stretch on its
 * calendar both read this, so they cannot disagree — which they used to,
 * showing "12 dni zapasu" above a calendar filling only eight.
 */
export function stockedDaysLeft(
  startedAt: Date,
  targetDays: number,
  dailyGramsSnapshot: number,
  purchasedG: number,
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): number {
  if (dailyGramsSnapshot <= 0) return 0;
  const boughtDays = Math.min(Math.floor(purchasedG / dailyGramsSnapshot), targetDays);
  const sched = planSchedule(startedAt, targetDays, now, paused);
  // Days already fed have eaten into the stock.
  const eaten = sched.status === "active" ? sched.dayNumber - 1 : 0;
  return Math.max(0, Math.min(boughtDays - eaten, sched.daysLeft));
}

/**
 * The one answer to "how many days of food are left" for a pet.
 *
 * With a started plan it is the food bought for that plan; otherwise it falls
 * back to the plain stock tracker. Every screen that shows a days-left figure
 * goes through here — the Today screen and the pet page used to compute it
 * from different sources and showed "7 dni zapasu" and "0 days left" for the
 * same pet at the same moment.
 */
export function daysOfFoodLeft(
  plan: Pick<StockUpPlan, "startedAt" | "targetDays" | "dailyGramsSnapshot"> | null,
  purchasedG: number,
  stockDaysLeft: number | null,
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): number | null {
  if (plan?.startedAt) {
    return stockedDaysLeft(plan.startedAt, plan.targetDays, plan.dailyGramsSnapshot, purchasedG, now, paused);
  }
  return stockDaysLeft;
}

export function stockedWindow(
  startedAt: Date,
  targetDays: number,
  dailyGramsSnapshot: number,
  purchasedG: number,
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): { from: Date; to: Date } | null {
  const days = stockedDays(startedAt, targetDays, dailyGramsSnapshot, purchasedG, now, paused);
  if (days.length === 0) return null;
  return { from: planWindow(startedAt, targetDays, now, paused)!.from, to: days[days.length - 1] };
}

/** The days the food bought will actually be eaten on — `stockedWindow`, day by day. */
export function stockedDays(
  startedAt: Date,
  targetDays: number,
  dailyGramsSnapshot: number,
  purchasedG: number,
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): Date[] {
  const covered = stockedDaysLeft(startedAt, targetDays, dailyGramsSnapshot, purchasedG, now, paused);
  return planDays(startedAt, targetDays, now, paused).slice(0, Math.max(0, covered));
}

/**
 * Plans drop out of the active list once they're done — either archived by hand
 * or simply past their last day.
 */
export function isPlanArchived(
  plan: Pick<StockUpPlan, "startedAt" | "targetDays" | "archivedAt">,
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): boolean {
  if (plan.archivedAt != null) return true;
  if (plan.startedAt == null) return false;
  return planSchedule(plan.startedAt, plan.targetDays, now, paused).status === "ended";
}

/**
 * The plan the Today screen should count down: the earliest-starting plan that
 * still covers today or begins later. Plans already used up are ignored so the
 * screen falls back to plain stock tracking.
 */
export function activePlan<T extends Pick<StockUpPlan, "startedAt" | "targetDays" | "archivedAt">>(
  plans: T[],
  now: Date = new Date(),
  paused: PausedDays = NO_PAUSES,
): T | null {
  const live = plans
    .filter((p) => p.startedAt != null && p.archivedAt == null)
    .filter((p) => planSchedule(p.startedAt!, p.targetDays, now, paused).daysLeft > 0)
    .sort((a, b) => a.startedAt!.getTime() - b.startedAt!.getTime());
  return live[0] ?? null;
}

export function planProgress(plan: StockUpPlan, totals: StockUpTotals): PlanProgress {
  const targets: Targets = {
    muscleG: plan.targetMuscleG,
    boneG: plan.targetBoneG,
    organsG: plan.targetOrgansG,
    liverG: plan.targetLiverG,
    vegG: plan.targetVegG,
    fruitsG: plan.targetFruitsG,
  };
  const completedRows = {} as Record<RowKey, boolean>;
  let complete = true;
  for (const k of ROW_ORDER) {
    const target = targets[k];
    const hit = target <= 0 || totals[k] >= target;
    completedRows[k] = hit;
    if (!hit) complete = false;
  }
  return { totals, completedRows, complete };
}

