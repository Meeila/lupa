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
  muscleG: "#7c3aed",
  boneG: "#a3a3a3",
  organsG: "#d97706",
  liverG: "#dc2626",
  vegG: "#16a34a",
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

