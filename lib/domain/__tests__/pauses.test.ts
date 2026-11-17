import {
  afterFeedingTime,
  dayFromKey,
  dayKey,
  dayKeysFrom,
  feedingDays,
  feedingDaysBetween,
  feedingTimeBetween,
  pausedStretch,
} from "../pauses";
import { snapshotFromInputs } from "../runout";
import {
  activePlan,
  isPlanArchived,
  planDays,
  planRange,
  planSchedule,
  planWindow,
  stockedDays,
  stockedDaysLeft,
} from "../stockUp";

const DAY = 86_400_000;
const d = (day: number, hour = 12) => new Date(2026, 10, day, hour); // November 2026
const paused = (...days: number[]) => new Set(days.map((n) => dayKey(d(n))));
const keys = (days: Date[]) => days.map(dayKey);

describe("naming days", () => {
  it("writes a day as a local date and reads it back", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(dayFromKey("2026-01-05").getDate()).toBe(5);
  });

  it("lists consecutive days across a month's end", () => {
    expect(dayKeysFrom(d(29), 3)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
  });

  it("finds the whole stretch a paused day belongs to", () => {
    const p = paused(10, 11, 12, 20);
    expect(pausedStretch(dayKey(d(11)), p)).toEqual(["2026-11-10", "2026-11-11", "2026-11-12"]);
    expect(pausedStretch(dayKey(d(20)), p)).toEqual(["2026-11-20"]);
    expect(pausedStretch(dayKey(d(15)), p)).toEqual([]);
  });
});

describe("counting the days that are fed", () => {
  it("skips paused days", () => {
    expect(feedingDaysBetween(d(10), d(17), paused())).toBe(7);
    expect(feedingDaysBetween(d(10), d(17), paused(12, 13))).toBe(5);
  });

  it("steps over paused days to find the next ones fed", () => {
    expect(keys(feedingDays(d(10), 3, paused(11, 12)))).toEqual(["2026-11-10", "2026-11-13", "2026-11-14"]);
  });

  it("starts after a pause when the first day is itself paused", () => {
    expect(keys(feedingDays(d(10), 2, paused(10)))).toEqual(["2026-11-11", "2026-11-12"]);
  });
});

describe("a plan with a holiday in it", () => {
  // Ten days from the 10th: without a pause it ends on the 19th.
  const START = d(10);

  it("ends later by exactly the days paused", () => {
    expect(dayKey(planRange(START, 10).to)).toBe("2026-11-19");
    expect(dayKey(planRange(START, 10, paused(14, 15, 16)).to)).toBe("2026-11-22");
  });

  it("does not count down while paused", () => {
    const p = paused(14, 15, 16);
    expect(planSchedule(START, 10, d(13), p).daysLeft).toBe(7);
    expect(planSchedule(START, 10, d(14), p)).toMatchObject({ daysLeft: 6, pausedToday: true });
    expect(planSchedule(START, 10, d(16), p)).toMatchObject({ daysLeft: 6, pausedToday: true });
    expect(planSchedule(START, 10, d(17), p)).toMatchObject({ daysLeft: 6, pausedToday: false });
  });

  it("is still running on the days it would otherwise have ended", () => {
    const p = paused(14, 15, 16);
    expect(planSchedule(START, 10, d(20)).status).toBe("ended");
    expect(planSchedule(START, 10, d(20), p).status).toBe("active");
    expect(planSchedule(START, 10, d(22), p).daysLeft).toBe(1);
    expect(planSchedule(START, 10, d(23), p).status).toBe("ended");
    expect(isPlanArchived({ startedAt: START, targetDays: 10, archivedAt: null }, d(20), p)).toBe(false);
    expect(activePlan([{ startedAt: START, targetDays: 10, archivedAt: null }], d(20), p)).not.toBeNull();
  });

  it("lists the days still to be fed around the pause", () => {
    const days = keys(planDays(START, 10, d(13), paused(14, 15, 16)));
    expect(days).toHaveLength(7);
    expect(days.slice(0, 3)).toEqual(["2026-11-13", "2026-11-17", "2026-11-18"]);
    expect(dayKey(planWindow(START, 10, d(13), paused(14, 15, 16))!.to)).toBe("2026-11-22");
  });

  it("keeps the food bought: the same portions, on later days", () => {
    // Six days' food for a ten-day plan, three of them eaten by the 13th.
    const p = paused(14, 15, 16);
    expect(stockedDaysLeft(START, 10, 500, 3000, d(13))).toBe(3);
    expect(stockedDaysLeft(START, 10, 500, 3000, d(13), p)).toBe(3);
    expect(keys(stockedDays(START, 10, 500, 3000, d(13), p))).toEqual([
      "2026-11-13",
      "2026-11-17",
      "2026-11-18",
    ]);
    // Back from the holiday nothing has been eaten in the meantime.
    expect(stockedDaysLeft(START, 10, 500, 3000, d(17), p)).toBe(2);
    expect(stockedDaysLeft(START, 10, 500, 3000, d(17))).toBe(0);
  });

  it("ignores pauses that fall outside the plan", () => {
    expect(dayKey(planRange(START, 10, paused(1, 2, 25)).to)).toBe("2026-11-19");
  });

  it("putting a paused day back restores the original end", () => {
    const p = paused(14, 15);
    p.delete(dayKey(d(15)));
    expect(dayKey(planRange(START, 10, p).to)).toBe("2026-11-20");
  });
});

describe("stock without a plan", () => {
  // 3500 g at 500 g a day, bought on the 10th at noon: seven days, out on the 17th.
  const bought = { dailyGrams: 500, purchaseGrams: 3500, purchasedAt: d(10) };

  it("runs out later by the days paused", () => {
    const plain = snapshotFromInputs({ ...bought, now: d(12) });
    const held = snapshotFromInputs({ ...bought, now: d(12), paused: paused(13, 14) });
    expect(dayKey(plain.runoutDate)).toBe("2026-11-17");
    expect(dayKey(held.runoutDate)).toBe("2026-11-19");
    expect(held.runoutDate.getTime() - plain.runoutDate.getTime()).toBe(2 * DAY);
  });

  it("eats nothing during the pause", () => {
    const before = snapshotFromInputs({ ...bought, now: d(13, 0), paused: paused(13, 14) });
    const after = snapshotFromInputs({ ...bought, now: d(15, 0), paused: paused(13, 14) });
    expect(after.currentGrams).toBe(before.currentGrams);
    expect(after.daysLeft).toBe(before.daysLeft);
  });

  it("counts days of food, not days on the calendar", () => {
    const held = snapshotFromInputs({ ...bought, now: d(12), paused: paused(13, 14, 15, 16) });
    expect(held.daysLeft).toBe(5);
  });

  it("a pause after the food is gone changes nothing", () => {
    const held = snapshotFromInputs({ ...bought, now: d(12), paused: paused(25) });
    expect(dayKey(held.runoutDate)).toBe("2026-11-17");
  });

  it("measures eating time and its inverse consistently", () => {
    const p = paused(13, 14);
    const end = afterFeedingTime(d(10), 7 * DAY, p);
    expect(feedingTimeBetween(d(10), end, p)).toBe(7 * DAY);
  });
});
