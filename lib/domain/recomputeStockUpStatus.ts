import {
  clearStockUpCompletion,
  markStockUpCompleted,
  purchaseTotalsForStockUp,
} from "../db/queries/stockUp";
import type { StockUpPlan } from "../db/schema";
import { planProgress, type PlanProgress } from "./stockUp";

/**
 * Recompute the plan's completed_at flag based on linked purchases. Sets it
 * when every target is met, clears it otherwise. Called after a purchase is
 * inserted, updated or deleted within a plan.
 */
export async function recomputeStockUpStatus(plan: StockUpPlan): Promise<PlanProgress> {
  const totals = await purchaseTotalsForStockUp(plan.id);
  const progress = planProgress(plan, totals);
  const wasComplete = plan.completedAt != null;
  if (progress.complete && !wasComplete) {
    await markStockUpCompleted(plan.id);
  } else if (!progress.complete && wasComplete) {
    await clearStockUpCompletion(plan.id);
  }
  return progress;
}
