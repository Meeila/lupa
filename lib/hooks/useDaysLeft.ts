import { useQuery } from "@tanstack/react-query";

import { listPausedDays } from "../db/queries/pauses";
import { listStockUps, purchaseTotalsForStockUp } from "../db/queries/stockUp";
import { activePlan, daysOfFoodLeft } from "../domain/stockUp";
import { usePausedDays } from "./usePausedDays";
import { useStock } from "./useStock";

/**
 * Days of food left for a pet, computed the same way the Today screen does.
 *
 * Query keys match Today's on purpose, so both screens read one cache and
 * cannot show different numbers for the same pet.
 */
export function useDaysLeft(petId: number | null | undefined): number | null {
  const stock = useStock(petId);
  const paused = usePausedDays(petId);

  const plan = useQuery({
    queryKey: ["active-plan", petId],
    queryFn: async () =>
      petId ? activePlan(await listStockUps(petId), new Date(), await listPausedDays(petId)) : null,
    enabled: petId != null,
  });

  const totals = useQuery({
    queryKey: ["stock-up-totals", plan.data?.id],
    queryFn: () => purchaseTotalsForStockUp(plan.data!.id),
    enabled: plan.data != null,
  });

  const t = totals.data;
  const purchasedG = t ? t.muscleG + t.boneG + t.organsG + t.liverG + t.vegG + t.fruitsG : 0;
  return daysOfFoodLeft(plan.data ?? null, purchasedG, stock.data?.daysLeft ?? null, new Date(), paused);
}
