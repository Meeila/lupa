import { format } from "date-fns";
import { enUS, pl } from "date-fns/locale";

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

describe("the calendar header", () => {
  it("uses the standalone token", () => {
    // Guards the actual call site: a refactor back to MMMM would read
    // "września 2026" as a heading, which is wrong Polish.
    const src = require("fs").readFileSync(
      require("path").join(__dirname, "../../ui/PlanCalendar.tsx"),
      "utf8",
    );
    expect(src).toContain('"LLLL yyyy"');
    expect(src).not.toContain('"MMMM yyyy"');
  });
});
