import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import { LocaleConfig } from "react-native-calendars";

import en from "./en";
import pl from "./pl";

export const LANGUAGES = ["pl", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** What the phone asks for, when we can serve it. */
export function deviceLanguage(): Language {
  const code = Localization.getLocales()[0]?.languageCode;
  return (LANGUAGES as readonly string[]).includes(code ?? "") ? (code as Language) : "en";
}

/**
 * `null` means "follow the phone" — the stored setting is an explicit choice,
 * and its absence is not the same as choosing English.
 */
export function resolveLanguage(override: Language | null | undefined): Language {
  return override ?? deviceLanguage();
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, pl: { translation: pl } },
  lng: deviceLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React Native escapes nothing to escape
  returnNull: false,
});

// react-native-calendars keeps its own month and day names.
LocaleConfig.locales.en = {
  monthNames: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
  monthNamesShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  dayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  dayNamesShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  today: "Today",
};
LocaleConfig.locales.pl = {
  monthNames: [
    "styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec",
    "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień",
  ],
  monthNamesShort: ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"],
  dayNames: ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"],
  dayNamesShort: ["nd", "pn", "wt", "śr", "cz", "pt", "sb"],
  today: "dziś",
};

/** Point every locale-aware library at the same language. */
export function applyLanguage(lang: Language) {
  if (i18n.language !== lang) void i18n.changeLanguage(lang);
  LocaleConfig.defaultLocale = lang;
}

applyLanguage(deviceLanguage());

export default i18n;
