import i18n from "./index";

/**
 * A fixed-decimal number in the app's language: "1.58" in English, "1,58" in
 * Polish. Display only — never feed the result back into parseFloat.
 */
export function formatNumber(value: number, digits: number): string {
  const s = value.toFixed(digits);
  return i18n.language === "pl" ? s.replace(".", ",") : s;
}

/** Grams shown as kilograms, e.g. formatKg(1580) → "1,58". */
export function formatKg(grams: number, digits = 2): string {
  return formatNumber(grams / 1000, digits);
}
