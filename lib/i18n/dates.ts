import { format } from "date-fns";
import { enUS, pl } from "date-fns/locale";

import i18n from "./index";

const LOCALES = { en: enUS, pl } as const;

/**
 * date-fns needs the locale passed per call, which is easy to forget at one of
 * the dozen call sites. Going through here means a date can't quietly render
 * in English inside a Polish screen.
 */
export function formatDate(date: Date | number, pattern: string): string {
  const locale = LOCALES[i18n.language as keyof typeof LOCALES] ?? enUS;
  return format(date, pattern, { locale });
}
