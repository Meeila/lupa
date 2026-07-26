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
};

/**
 * Where a plan sits relative to today. A plan whose start day hasn't arrived
 * still has all its days ahead — a 10-day plan starting July 26 reads as 10
 * days left, not as 10 minus the wait.
 */
export function planSchedule(
  startedAt: Date,
  targetDays: number,
  now: Date = new Date(),
): PlanSchedule {
  // Rounding absorbs DST-shortened days.
  const elapsed = Math.round(
    (startOfDay(now).getTime() - startOfDay(startedAt).getTime()) / MS_PER_DAY,
  );
  if (elapsed < 0) {
    return { status: "scheduled", daysUntilStart: -elapsed, dayNumber: 0, daysLeft: targetDays };
  }
  if (elapsed < targetDays) {
    return {
      status: "active",
      daysUntilStart: 0,
      dayNumber: elapsed + 1,
      daysLeft: targetDays - elapsed,
    };
  }
  return { status: "ended", daysUntilStart: 0, dayNumber: targetDays, daysLeft: 0 };
}

/** A plan is "feeding" (purchases locked) once its start day has arrived. */
export function isPlanFeeding(startedAt: Date | null, now: Date = new Date()): boolean {
  return startedAt != null && startOfDay(startedAt).getTime() <= startOfDay(now).getTime();
}

/**
 * The days a plan still covers on a calendar: from its start day (or today, once
 * underway) through its final day. The span always holds `daysLeft` days, so the
 * highlighted stretch matches the number on screen.
 */
export function planWindow(
  startedAt: Date,
  targetDays: number,
  now: Date = new Date(),
): { from: Date; to: Date } | null {
  const sched = planSchedule(startedAt, targetDays, now);
  if (sched.daysLeft <= 0) return null;
  const start = startOfDay(startedAt);
  const from = sched.status === "scheduled" ? start : startOfDay(now);
  return {
    from,
    to: new Date(from.getFullYear(), from.getMonth(), from.getDate() + sched.daysLeft - 1),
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
    .filter((p) => planSchedule(p.startedAt!, p.targetDays, now).daysLeft > 0)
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

