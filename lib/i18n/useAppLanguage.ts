import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { getSettings } from "../db/queries/settings";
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

  useEffect(() => {
    applyLanguage(resolveLanguage(stored));
  }, [stored]);
}
