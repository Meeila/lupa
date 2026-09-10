// Hermes ships Intl but not Intl.PluralRules, so i18next cannot work out that
// Polish needs "many" for 12 — it falls back to English and the headline
// counter reads "12 days left" inside an otherwise Polish screen. Forced
// rather than conditional so every platform resolves plurals identically.
import "@formatjs/intl-pluralrules/polyfill-force";
import "@formatjs/intl-pluralrules/locale-data/en";
import "@formatjs/intl-pluralrules/locale-data/pl";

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

/**
 * Node has Intl.PluralRules, so the plural tests pass in jest whatever the app
 * engine does. This asserts the thing those tests cannot: that the engine
 * actually running the app agrees about Polish.
 */
if (__DEV__) {
  const pr = new Intl.PluralRules("pl");
  const got = [1, 2, 5].map((n) => pr.select(n)).join(",");
  if (got !== "one,few,many") {
    console.error(
      `i18n: Polish plural rules resolve as "${got}", expected "one,few,many". ` +
        "Plural strings will silently fall back to English.",
    );
  }
}

applyLanguage(deviceLanguage());

export default i18n;
