import type { Breakdown } from "./barf";
import type { StockUpPlan } from "../db/schema";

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
  muscleG: "#fd4900",
  boneG: "#ab6b43",
  organsG: "#ff8b16",
  liverG: "#9a3412",
  vegG: "#759900",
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

/**
 * Per-component surplus across all plans, clamped non-negative per component.
 * Surplus per plan = max(0, purchased[k] - target[k]); sum across plans.
 * (Per-plan, not pet-wide, so an under-bought plan doesn't hide another plan's surplus.)
 */
export function leftoverFromPlans(
  plans: StockUpPlan[],
  totalsByPlanId: Map<number, StockUpTotals>,
): Targets {
  const out: Targets = {
    muscleG: 0,
    boneG: 0,
    organsG: 0,
    liverG: 0,
    vegG: 0,
    fruitsG: 0,
  };
  for (const p of plans) {
    const totals = totalsByPlanId.get(p.id);
    if (!totals) continue;
    out.muscleG += Math.max(0, totals.muscleG - p.targetMuscleG);
    out.boneG += Math.max(0, totals.boneG - p.targetBoneG);
    out.organsG += Math.max(0, totals.organsG - p.targetOrgansG);
    out.liverG += Math.max(0, totals.liverG - p.targetLiverG);
    out.vegG += Math.max(0, totals.vegG - p.targetVegG);
    out.fruitsG += Math.max(0, totals.fruitsG - p.targetFruitsG);
  }
  return out;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Whole calendar days from `a` to `b`; rounding absorbs DST-shortened days. */
function calendarDaysBetween(a: Date, b: Date): number {
  return Math.round((startOfLocalDay(b).getTime() - startOfLocalDay(a).getTime()) / MS_PER_DAY);
}

export type PlanCoverage = {
  /** Days of food still ahead — always equals the number of days in [from, to]. */
  daysLeft: number;
  /** First covered day, or null once the plan is used up. */
  from: Date | null;
  /** Last covered day, or null once the plan is used up. */
  to: Date | null;
};

/**
 * The stretch of days a started plan still covers. A plan whose start day is in
 * the future covers its whole window (a 10-day plan starting July 26 shows 10
 * days left, July 26–Aug 4); once it is underway, only the days after today
 * remain, so the count always matches what the calendar highlights.
 */
export function planCoverage(
  startedAt: Date,
  targetDays: number,
  now: Date = new Date(),
): PlanCoverage {
  const start = startOfLocalDay(startedAt);
  const today = startOfLocalDay(now);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + targetDays - 1);

  if (start.getTime() > today.getTime()) {
    return { daysLeft: targetDays, from: start, to: end };
  }

  const daysLeft = calendarDaysBetween(today, end);
  if (daysLeft <= 0) return { daysLeft: 0, from: null, to: null };
  return {
    daysLeft,
    from: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
    to: end,
  };
}

/**
 * The plan the Today screen should count down: the earliest-starting plan that
 * still covers today or begins later. Plans already used up are ignored so the
 * screen falls back to plain stock tracking.
 */
export function activePlan<T extends Pick<StockUpPlan, "startedAt" | "targetDays" | "archivedAt">>(
  plans: T[],
  now: Date = new Date(),
): T | null {
  const live = plans
    .filter((p) => p.startedAt != null && p.archivedAt == null)
    .filter((p) => planCoverage(p.startedAt!, p.targetDays, now).daysLeft > 0)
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

