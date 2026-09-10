/**
 * Date shapes per language — pure data, deliberately free of any i18next or
 * React Native import so tests can read it without booting the app's runtime.
 *
 * Field order is a property of the language, not of the call site: English
 * writes "Sep 8", Polish writes "8 wrz". Passing raw patterns around meant
 * every caller silently baked in English order, which is how the stock screen
 * came to read "wrz 8 → wrz 21".
 *
 * Polish month names also decline: "LLLL" is the standalone nominative
 * ("wrzesień"), "MMMM" the genitive that belongs inside a date ("8 września").
 * Both appear below, deliberately.
 */
export type DateStyle =
  | "dayMonth"
  | "weekdayDayMonth"
  | "dayMonthYear"
  | "weekdayDayMonthTime"
  | "monthYear"
  | "longDate"
  | "time";

export const DATE_PATTERNS: Record<"en" | "pl", Record<DateStyle, string>> = {
  en: {
    dayMonth: "MMM d",
    weekdayDayMonth: "EEE, MMM d",
    dayMonthYear: "MMM d, yyyy",
    weekdayDayMonthTime: "EEE, MMM d · HH:mm",
    monthYear: "LLLL yyyy",
    longDate: "MMMM d, yyyy",
    time: "p",
  },
  pl: {
    dayMonth: "d MMM",
    weekdayDayMonth: "EEE, d MMM",
    dayMonthYear: "d MMM yyyy",
    weekdayDayMonthTime: "EEE, d MMM · HH:mm",
    monthYear: "LLLL yyyy",
    longDate: "d MMMM yyyy",
    time: "p",
  },
};
