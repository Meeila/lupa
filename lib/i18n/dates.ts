import { format } from "date-fns";
import { enUS, pl } from "date-fns/locale";

import i18n from "./index";
import { DATE_PATTERNS, type DateStyle } from "./datePatterns";

const LOCALES = { en: enUS, pl } as const;

/**
 * Formats a date in the app's current language, choosing the pattern by
 * meaning rather than by literal token string. See datePatterns.ts for why
 * the call site does not get to pick the field order.
 */
export function formatDate(date: Date | number, style: DateStyle): string {
  const lang = (i18n.language in DATE_PATTERNS ? i18n.language : "en") as "en" | "pl";
  return format(date, DATE_PATTERNS[lang][style], { locale: LOCALES[lang] });
}

export type { DateStyle };
