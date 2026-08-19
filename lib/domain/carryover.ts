import { ROW_ORDER, type RowKey, type StockUpTotals, type Targets } from "./stockUp";

/**
 * Carrying a plan's imbalance into the next one.
 *
 * Adjusting a plan's length to what you actually bought recomputes its targets
 * at the ideal ratios, which quietly forgives any imbalance: buy heavy on meat
 * and light on bone and the deficit disappears from the record. Over months
 * that drifts the diet. A carryover keeps the difference and applies it to the
 * next plan's targets instead.
 *
 * Sign convention: a carryover is *an adjustment to the next plan's targets*.
 * Bought too much muscle → negative (buy less next time). Bought too little
 * bone → positive (buy more).
 */
export type Carryover = Targets;

export const ZERO_CARRYOVER: Carryover = {
  muscleG: 0,
  boneG: 0,
  organsG: 0,
  liverG: 0,
  vegG: 0,
  fruitsG: 0,
};

/** A component is only worth carrying if it's off by more than a rounding error. */
const SIGNIFICANT_G = 50;

/** What this plan under- or over-bought, per component. */
export function componentBalance(targets: Targets, totals: StockUpTotals): Carryover {
  const out = { ...ZERO_CARRYOVER };
  for (const k of ROW_ORDER) {
    out[k] = targets[k] - totals[k];
  }
  return out;
}

/** True when at least one component is off by enough to be worth acting on. */
export function isSignificant(carryover: Carryover): boolean {
  return ROW_ORDER.some((k) => Math.abs(carryover[k]) >= SIGNIFICANT_G);
}

/**
 * Apply a carryover to a fresh plan's targets.
 *
 * Targets are clamped at zero — a surplus larger than the next plan's whole
 * target means "buy none of this", never a negative shopping list. The excess
 * beyond that is deliberately dropped rather than carried on indefinitely.
 */
export function applyCarryover(base: Targets, carryover: Carryover): Targets {
  const out = { ...base };
  for (const k of ROW_ORDER) {
    out[k] = Math.max(0, base[k] + carryover[k]);
  }
  return out;
}

/** Human-readable summary, biggest difference first — for the prompt and the plan preview. */
export function describeCarryover(carryover: Carryover, labels: Record<RowKey, string>): string {
  const parts = ROW_ORDER.filter((k) => Math.abs(carryover[k]) >= SIGNIFICANT_G)
    .sort((a, b) => Math.abs(carryover[b]) - Math.abs(carryover[a]))
    .map((k) => {
      const v = carryover[k];
      const sign = v > 0 ? "+" : "−";
      return `${sign}${Math.abs(v)} g ${labels[k].toLowerCase()}`;
    });
  return parts.join(", ");
}

/**
 * What the "adjust from purchases" action should actually do.
 *
 * Day count is derived from total grams, but a plan can hit its total and still
 * be badly out of ratio — right kilos, wrong kilos. Deciding on the day count
 * alone dead-ends exactly the plans that most need correcting, so the two cases
 * are considered separately here.
 */
export type PlanAdjustment =
  | { type: "days"; newDays: number; balance: Carryover }
  | { type: "balance"; balance: Carryover }
  | { type: "none" };

export function planAdjustment(
  targets: Targets,
  totals: StockUpTotals,
  targetDays: number,
  dailyGramsSnapshot: number,
): PlanAdjustment {
  const totalBought = ROW_ORDER.reduce((sum, k) => sum + totals[k], 0);
  if (totalBought <= 0 || dailyGramsSnapshot <= 0) return { type: "none" };

  const newDays = Math.max(1, Math.floor(totalBought / dailyGramsSnapshot));
  const balance = componentBalance(targets, totals);

  if (newDays !== targetDays) return { type: "days", newDays, balance };
  // Same length, but the mix is off — offer to even it out next time.
  if (isSignificant(balance)) return { type: "balance", balance };
  return { type: "none" };
}
