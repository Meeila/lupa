import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

import { getSettings } from "../db/queries/settings";
import { listActivePets } from "../db/queries/pets";
import { recomputeAllPets } from "../domain/stock";
import { applyLanguage, resolveLanguage } from "./index";

/**
 * Keeps the active language in step with the stored setting.
 *
 * i18n initialises from the device language before React mounts, so the first
 * frame is never wrong; this only takes over once the saved override arrives,
 * and re-applies whenever it changes.
 */
export function useAppLanguage() {
  const settings = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const stored = settings.data?.language ?? null;

  const applied = useRef<string | null>(null);

  useEffect(() => {
    const next = resolveLanguage(stored);
    const isChange = applied.current !== null && applied.current !== next;
    applied.current = next;
    applyLanguage(next);

    // A scheduled notification froze its text when it was scheduled, so
    // switching language would otherwise leave a Polish reminder queued for
    // someone now reading English. Recomputing rewrites every pending one.
    if (isChange) {
      void (async () => {
        const pets = await listActivePets();
        await recomputeAllPets(pets.map((p) => p.id));
      })();
    }
  }, [stored]);
}
