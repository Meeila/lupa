import { useQuery } from "@tanstack/react-query";

import { listPausedDays } from "../db/queries/pauses";
import { NO_PAUSES, type PausedDays } from "../domain/pauses";

/** The pet's paused days; an empty set until they load, so nothing has to wait on them. */
export function usePausedDays(petId: number | null | undefined): PausedDays {
  const q = useQuery({
    queryKey: ["paused-days", petId],
    queryFn: () => listPausedDays(petId!),
    enabled: petId != null,
  });
  return q.data ?? NO_PAUSES;
}
