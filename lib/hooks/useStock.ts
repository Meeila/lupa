import { useQuery } from "@tanstack/react-query";
import { recomputeStock, type StockSnapshot } from "../domain/stock";

export function useStock(petId: number | null | undefined) {
  return useQuery<StockSnapshot | null>({
    queryKey: ["stock", petId],
    queryFn: async () => (petId ? recomputeStock(petId) : null),
    enabled: petId != null,
    staleTime: 60_000,
  });
}
