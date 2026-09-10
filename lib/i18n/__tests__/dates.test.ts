import { format } from "date-fns";
import { enUS, pl } from "date-fns/locale";

import { DATE_PATTERNS } from "../datePatterns";

/**
 * Polish month names decline. "MMMM" gives the genitive used inside a date —
 * "10 września" — while a bare month heading needs the nominative, "wrzesień".
 * date-fns spells that difference M (formatting) versus L (standalone), and
 * English hides the bug completely because both render "September".
 */
describe("month names", () => {
  const september = new Date(2026, 8, 10);

  it("uses the nominative for a standalone Polish month heading", () => {
    expect(format(september, "LLLL yyyy", { locale: pl })).toBe("wrzesień 2026");
  });

  it("still gives the genitive inside a full Polish date", () => {
    expect(format(september, "d MMMM yyyy", { locale: pl })).toBe("10 września 2026");
  });

  it("is indistinguishable in English, which is why this needs a test", () => {
    expect(format(september, "LLLL yyyy", { locale: enUS })).toBe(
      format(september, "MMMM yyyy", { locale: enUS }),
    );
  });
});

describe("field order", () => {
  it("puts the day before the month in Polish", () => {
    // "8 wrz", never "wrz 8". English is the other way round, which is exactly
    // why hardcoding one pattern for both languages went unnoticed.
    for (const style of ["dayMonth", "weekdayDayMonth", "dayMonthYear"] as const) {
      const plPattern: string = DATE_PATTERNS.pl[style];
      const enPattern: string = DATE_PATTERNS.en[style];
      expect(plPattern.indexOf("d")).toBeLessThan(plPattern.indexOf("MMM"));
      expect(enPattern.indexOf("MMM")).toBeLessThan(enPattern.indexOf("d"));
    }
  });

  it("renders a Polish range the way a Polish reader writes it", () => {
    const from = new Date(2026, 8, 8);
    expect(format(from, DATE_PATTERNS.pl.dayMonth, { locale: pl })).toBe("8 wrz");
    expect(format(from, DATE_PATTERNS.en.dayMonth, { locale: enUS })).toBe("Sep 8");
  });

  it("covers every style in both languages", () => {
    expect(Object.keys(DATE_PATTERNS.pl).sort()).toEqual(Object.keys(DATE_PATTERNS.en).sort());
  });
});

describe("the calendar header", () => {
  it("uses the standalone token", () => {
    // Guards the actual call site: a refactor back to MMMM would read
    // "września 2026" as a heading, which is wrong Polish.
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "../../ui/PlanCalendar.tsx"),
      "utf8",
    );
    expect(src).toContain('"monthYear"');
    expect(DATE_PATTERNS.pl.monthYear).toBe("LLLL yyyy");
  });
});
