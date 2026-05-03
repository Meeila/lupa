import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getSettings, updateSettings } from "../db/queries/settings";

export function useActivePetId() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: getSettings,
    select: (s) => s.activePetId,
  });
}

export function useSetActivePetId() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number | null) => updateSettings({ activePetId: id }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}
