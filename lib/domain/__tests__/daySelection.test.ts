import { selectDay, selectionEnd, setDayCount, type DaySelection } from "../daySelection";

const MAX = 90;
const TODAY = new Date(2026, 8, 1); // Sep 1 2026
const d = (day: number) => new Date(2026, 8, day);
const iso = (x: Date | null) =>
  x ? `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}` : null;

const fresh: DaySelection = { start: TODAY, days: 0, awaitingEnd: false };

describe("selectDay", () => {
  it("the first tap opens a one-day range and waits for the end", () => {
    const s = selectDay(fresh, d(3), MAX);
    expect(iso(s.start)).toBe("2026-09-03");
    expect(s.days).toBe(1);
    expect(s.awaitingEnd).toBe(true);
  });

  it("the second tap closes the range, counting both ends", () => {
    const s = selectDay(selectDay(fresh, d(1), MAX), d(20), MAX);
    expect(s.days).toBe(20);
    expect(iso(s.start)).toBe("2026-09-01");
    expect(iso(selectionEnd(s))).toBe("2026-09-20");
    expect(s.awaitingEnd).toBe(false);
  });

  it("tapping the same day twice keeps a single day", () => {
    const s = selectDay(selectDay(fresh, d(5), MAX), d(5), MAX);
    expect(s.days).toBe(1);
  });

  it("tapping before the start restarts there instead of inverting the range", () => {
    const s = selectDay(selectDay(fresh, d(10), MAX), d(4), MAX);
    expect(iso(s.start)).toBe("2026-09-04");
    expect(s.days).toBe(1);
    expect(s.awaitingEnd).toBe(true);
  });

  it("tapping again after a finished range starts a new one", () => {
    const done = selectDay(selectDay(fresh, d(1), MAX), d(10), MAX);
    const s = selectDay(done, d(15), MAX);
    expect(iso(s.start)).toBe("2026-09-15");
    expect(s.days).toBe(1);
  });

  it("never selects more than the maximum", () => {
    const s = selectDay(selectDay(fresh, d(1), MAX), new Date(2027, 0, 1), MAX);
    expect(s.days).toBe(MAX);
  });

  it("ignores the time of day", () => {
    const s = selectDay(
      selectDay(fresh, new Date(2026, 8, 1, 23, 30), MAX),
      new Date(2026, 8, 3, 0, 15),
      MAX,
    );
    expect(s.days).toBe(3);
  });
});

describe("setDayCount", () => {
  it("highlights the typed number of days from the start", () => {
    const s = setDayCount({ start: TODAY, days: 0, awaitingEnd: false }, 20, MAX);
    expect(s.days).toBe(20);
    expect(iso(s.start)).toBe("2026-09-01");
    expect(iso(selectionEnd(s))).toBe("2026-09-20");
  });

  it("clamps to the maximum and never goes negative", () => {
    expect(setDayCount(fresh, 500, MAX).days).toBe(MAX);
    expect(setDayCount(fresh, -3, MAX).days).toBe(0);
  });

  it("clearing to zero leaves nothing selected", () => {
    expect(selectionEnd(setDayCount(fresh, 0, MAX))).toBeNull();
  });

  it("counting stops waiting for a second tap", () => {
    const mid = selectDay(fresh, d(2), MAX);
    expect(setDayCount(mid, 5, MAX).awaitingEnd).toBe(false);
  });
});
