import { createInstance } from "i18next";

import en from "../en";
import pl from "../pl";

/**
 * Exercises i18next's plural selection against the real resource files.
 *
 * Polish picks "one" only for exactly 1, then "few" for 2-4, and "many" for
 * 5-21 — so a resource tree that only carries _one/_other renders "5 dzień".
 * That is the specific bug this guards.
 *
 * Note this runs on Node's Intl. It proves the resources are shaped correctly;
 * it does not prove Hermes behaves identically on device.
 */
function instance(lng: "pl" | "en") {
  const i = createInstance();
  void i.init({
    lng,
    resources: { en: { translation: en }, pl: { translation: pl } },
    interpolation: { escapeValue: false },
  });
  return i;
}

describe("Polish plurals", () => {
  const pluralOf = (i: ReturnType<typeof instance>, count: number) =>
    i.t("today.daysLeft", { count });

  it("uses the singular only for exactly one", () => {
    const i = instance("pl");
    expect(pluralOf(i, 1)).toBe("dzień zapasu");
    for (const n of [0, 2, 3, 4, 5, 11, 21, 22, 25, 100]) {
      expect(pluralOf(i, n)).toBe("dni zapasu");
    }
  });

  it("counts days-until-start the same way", () => {
    const i = instance("pl");
    expect(i.t("today.inDays", { count: 1 })).toBe("za 1 dzień");
    expect(i.t("today.inDays", { count: 3 })).toBe("za 3 dni");
    expect(i.t("today.inDays", { count: 7 })).toBe("za 7 dni");
    expect(i.t("today.inDays", { count: 22 })).toBe("za 22 dni");
  });

  it("pluralises plan titles", () => {
    const i = instance("pl");
    expect(i.t("stock.planTitle", { count: 1 })).toBe("Zapas na 1 dzień");
    expect(i.t("stock.planTitle", { count: 10 })).toBe("Zapas na 10 dni");
  });

  it("still works in English", () => {
    const i = instance("en");
    expect(pluralOf(i, 1)).toBe("day left");
    expect(pluralOf(i, 5)).toBe("days left");
    expect(i.t("today.inDays", { count: 1 })).toBe("in 1 day");
    expect(i.t("today.inDays", { count: 3 })).toBe("in 3 days");
  });
});
