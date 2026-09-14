import type { StockUpPlan } from "../../db/schema";
import {
  activePlan,
  computeTargets,
  daysOfFoodLeft,
  isPlanArchived,
  isPlanFeeding,
  planProgress,
  planRange,
  planSchedule,
  planWindow,
  stockedDaysLeft,
  stockedWindow,
} from "../stockUp";

const ADULT_DOG_RATIOS = {
  muscle: 0.5,
  bone: 0.15,
  organs: 0.15,
  liver: 0.05,
  fruits: 0.05,
  veg: 0.1,
};

const plan = (overrides?: Partial<StockUpPlan>): StockUpPlan => ({
  id: 1,
  petId: 1,
  targetDays: 7,
  dailyGramsSnapshot: 500,
  targetMuscleG: 1750,
  targetBoneG: 525,
  targetOrgansG: 525,
  targetLiverG: 175,
  targetVegG: 350,
  targetFruitsG: 175,
  createdAt: new Date(),
  completedAt: null,
  startedAt: null,
  archivedAt: null,
  ...overrides,
});

describe("computeTargets", () => {
  it("multiplies daily × days × ratios per component", () => {
    const t = computeTargets(500, 7, ADULT_DOG_RATIOS);
    // total = 3500
    expect(t.muscleG).toBe(1750); // 0.50 * 3500
    expect(t.boneG).toBe(525); // 0.15 * 3500
    expect(t.organsG).toBe(525); // 0.15 * 3500
    expect(t.liverG).toBe(175); // 0.05 * 3500
    expect(t.fruitsG).toBe(175); // 0.05 * 3500
    expect(t.vegG).toBe(350); // 0.10 * 3500
  });

  it("each component is the rounded multiplication of total × ratio", () => {
    const t = computeTargets(333, 5, ADULT_DOG_RATIOS);
    // total = 1665 -> muscle 833 (0.5 * 1665), bone 250 (0.15 * 1665 = 249.75 -> 250)
    expect(t.muscleG).toBe(833);
    expect(t.boneG).toBe(250);
  });
});

describe("planProgress", () => {
  it("flags complete when every component meets its target", () => {
    const p = plan();
    const totals = {
      muscleG: 1800,
      boneG: 600,
      organsG: 600,
      liverG: 200,
      vegG: 400,
      fruitsG: 200,
    };
    const r = planProgress(p, totals);
    expect(r.complete).toBe(true);
    expect(r.completedRows.muscleG).toBe(true);
    expect(r.completedRows.boneG).toBe(true);
  });

  it("not complete when one component is short", () => {
    const p = plan();
    const totals = {
      muscleG: 1800,
      boneG: 100, // short of 525
      organsG: 600,
      liverG: 200,
      vegG: 400,
      fruitsG: 200,
    };
    const r = planProgress(p, totals);
    expect(r.complete).toBe(false);
    expect(r.completedRows.boneG).toBe(false);
    expect(r.completedRows.muscleG).toBe(true);
  });

  it("zero targets count as met", () => {
    const p = plan({ targetFruitsG: 0, targetVegG: 0 });
    const totals = {
      muscleG: 1800,
      boneG: 600,
      organsG: 600,
      liverG: 200,
      vegG: 0,
      fruitsG: 0,
    };
    const r = planProgress(p, totals);
    expect(r.complete).toBe(true);
    expect(r.completedRows.vegG).toBe(true);
    expect(r.completedRows.fruitsG).toBe(true);
  });

  it("plans with no totals don't crash", () => {
    const p = plan();
    const totals = { muscleG: 0, boneG: 0, organsG: 0, liverG: 0, vegG: 0, fruitsG: 0 };
    const r = planProgress(p, totals);
    expect(r.complete).toBe(false);
  });

  it("exactly meeting a target counts as done", () => {
    const p = plan();
    const totals = {
      muscleG: 1750,
      boneG: 525,
      organsG: 525,
      liverG: 175,
      vegG: 350,
      fruitsG: 175,
    };
    const r = planProgress(p, totals);
    expect(r.complete).toBe(true);
  });
});

describe("activePlan", () => {
  const now = new Date(2026, 6, 10);

  it("ignores plans without a start day", () => {
    expect(activePlan([plan({ startedAt: null })], now)).toBeNull();
  });

  it("ignores used-up and archived plans", () => {
    const spent = plan({ id: 1, startedAt: new Date(2026, 5, 1), targetDays: 10 });
    const archived = plan({
      id: 2,
      startedAt: new Date(2026, 6, 20),
      targetDays: 10,
      archivedAt: new Date(2026, 6, 9),
    });
    expect(activePlan([spent, archived], now)).toBeNull();
  });

  it("prefers the plan underway over one starting later", () => {
    const underway = plan({ id: 1, startedAt: new Date(2026, 6, 8), targetDays: 10 });
    const upcoming = plan({ id: 2, startedAt: new Date(2026, 6, 20), targetDays: 10 });
    expect(activePlan([upcoming, underway], now)?.id).toBe(1);
  });

  it("falls through to an upcoming plan when nothing is underway", () => {
    const upcoming = plan({ id: 2, startedAt: new Date(2026, 6, 26), targetDays: 10 });
    expect(activePlan([upcoming], now)?.id).toBe(2);
  });
});

describe("planSchedule", () => {
  const at = (base: Date, deltaDays: number) => {
    const d = new Date(base);
    d.setDate(d.getDate() + deltaDays);
    return d;
  };
  const NOW = new Date(2026, 6, 21, 12, 0, 0); // local noon

  it("a future start date is scheduled, at full length", () => {
    const r = planSchedule(at(NOW, 3), 7, NOW);
    expect(r).toEqual({ status: "scheduled", daysUntilStart: 3, dayNumber: 0, daysLeft: 7 });
  });

  it("start today is day 1 with the full length remaining", () => {
    const r = planSchedule(at(NOW, 0), 7, NOW);
    expect(r).toEqual({ status: "active", daysUntilStart: 0, dayNumber: 1, daysLeft: 7 });
  });

  it("counts down mid-plan", () => {
    const r = planSchedule(at(NOW, -3), 7, NOW);
    expect(r).toEqual({ status: "active", daysUntilStart: 0, dayNumber: 4, daysLeft: 4 });
  });

  it("the last day has one day left", () => {
    const r = planSchedule(at(NOW, -6), 7, NOW);
    expect(r).toEqual({ status: "active", daysUntilStart: 0, dayNumber: 7, daysLeft: 1 });
  });

  it("past the end is ended with zero left", () => {
    const r = planSchedule(at(NOW, -7), 7, NOW);
    expect(r).toEqual({ status: "ended", daysUntilStart: 0, dayNumber: 7, daysLeft: 0 });
    const r2 = planSchedule(at(NOW, -20), 7, NOW);
    expect(r2.status).toBe("ended");
    expect(r2.daysLeft).toBe(0);
  });

  it("ignores time-of-day (counts whole calendar days)", () => {
    const start = new Date(2026, 6, 21, 23, 0, 0); // 11pm
    const now = new Date(2026, 6, 22, 1, 0, 0); // next day 1am — ~2h later but a new day
    const r = planSchedule(start, 7, now);
    expect(r.dayNumber).toBe(2);
    expect(r.daysLeft).toBe(6);
  });
});

describe("isPlanFeeding", () => {
  const NOW = new Date(2026, 6, 21, 12, 0, 0);
  const at = (deltaDays: number) => {
    const d = new Date(NOW);
    d.setDate(d.getDate() + deltaDays);
    return d;
  };

  it("null start is never feeding", () => {
    expect(isPlanFeeding(null, NOW)).toBe(false);
  });

  it("a future start is not feeding yet", () => {
    expect(isPlanFeeding(at(1), NOW)).toBe(false);
  });

  it("today's start is feeding", () => {
    expect(isPlanFeeding(at(0), NOW)).toBe(true);
  });

  it("a past start is feeding", () => {
    expect(isPlanFeeding(at(-5), NOW)).toBe(true);
  });
});

describe("planWindow", () => {
  // Local calendar day — toISOString() would shift midnight into the previous
  // day in any timezone ahead of UTC.
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  it("a scheduled plan covers its whole window", () => {
    // 10-day plan starting Jul 26, seen from Jul 10 → Jul 26 through Aug 4.
    const w = planWindow(new Date(2026, 6, 26), 10, new Date(2026, 6, 10))!;
    expect(iso(w.from)).toBe("2026-07-26");
    expect(iso(w.to)).toBe("2026-08-04");
  });

  it("an underway plan covers today through its last day", () => {
    const w = planWindow(new Date(2026, 6, 5), 10, new Date(2026, 6, 10))!;
    expect(iso(w.from)).toBe("2026-07-10");
    expect(iso(w.to)).toBe("2026-07-14");
  });

  it("the span always holds exactly daysLeft days", () => {
    const now = new Date(2026, 6, 10);
    for (const start of [new Date(2026, 6, 26), new Date(2026, 6, 10), new Date(2026, 6, 5)]) {
      const sched = planSchedule(start, 10, now);
      const w = planWindow(start, 10, now)!;
      const span = Math.round((w.to.getTime() - w.from.getTime()) / 86_400_000) + 1;
      expect(span).toBe(sched.daysLeft);
    }
  });

  it("is null once the plan has ended", () => {
    expect(planWindow(new Date(2026, 6, 1), 10, new Date(2026, 6, 20))).toBeNull();
  });
});

describe("planRange", () => {
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  it("spans the start day through the last day, inclusive", () => {
    const r = planRange(new Date(2026, 6, 26), 10);
    expect(iso(r.from)).toBe("2026-07-26");
    expect(iso(r.to)).toBe("2026-08-04");
  });

  it("a one-day plan starts and ends the same day", () => {
    const r = planRange(new Date(2026, 6, 26), 1);
    expect(iso(r.from)).toBe(iso(r.to));
  });

  it("ignores the time of day", () => {
    const r = planRange(new Date(2026, 6, 26, 22, 15), 2);
    expect(iso(r.from)).toBe("2026-07-26");
    expect(iso(r.to)).toBe("2026-07-27");
  });
});

describe("stockedWindow", () => {
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const START = new Date(2026, 6, 10);
  const DAILY = 500;

  it("nothing bought fills nothing", () => {
    expect(stockedWindow(START, 10, DAILY, 0, START)).toBeNull();
  });

  it("half the food fills half the window", () => {
    const w = stockedWindow(START, 10, DAILY, 5 * DAILY, START)!;
    expect(iso(w.from)).toBe("2026-07-10");
    expect(iso(w.to)).toBe("2026-07-14"); // 5 days
  });

  it("a fully stocked plan fills its whole window", () => {
    const w = stockedWindow(START, 10, DAILY, 10 * DAILY, START)!;
    expect(iso(w.to)).toBe("2026-07-19");
  });

  it("buying beyond the plan never overflows it", () => {
    const w = stockedWindow(START, 10, DAILY, 99 * DAILY, START)!;
    expect(iso(w.to)).toBe("2026-07-19");
  });

  it("a scheduled plan fills from its start day, not today", () => {
    const future = new Date(2026, 6, 20);
    const w = stockedWindow(future, 10, DAILY, 3 * DAILY, new Date(2026, 6, 10))!;
    expect(iso(w.from)).toBe("2026-07-20");
    expect(iso(w.to)).toBe("2026-07-22");
  });

  it("days already fed eat into the stock", () => {
    // 6 days bought; on day 4 the first three are gone, so 3 remain from today.
    const w = stockedWindow(START, 10, DAILY, 6 * DAILY, new Date(2026, 6, 13))!;
    expect(iso(w.from)).toBe("2026-07-13");
    expect(iso(w.to)).toBe("2026-07-15");
  });

  it("fills nothing once what was bought has been eaten", () => {
    expect(stockedWindow(START, 10, DAILY, 2 * DAILY, new Date(2026, 6, 13))).toBeNull();
  });

  it("partial days round down — half a day's food is no day", () => {
    expect(stockedWindow(START, 10, DAILY, DAILY / 2, START)).toBeNull();
  });

  it("an ended plan fills nothing", () => {
    expect(stockedWindow(START, 10, DAILY, 10 * DAILY, new Date(2026, 6, 25))).toBeNull();
  });

  it("guards against a zero daily portion", () => {
    expect(stockedWindow(START, 10, 0, 5000, START)).toBeNull();
  });
});

describe("isPlanArchived", () => {
  const now = new Date(2026, 6, 20);

  it("a manually archived plan is archived", () => {
    expect(isPlanArchived(plan({ archivedAt: new Date(2026, 6, 1), startedAt: now }), now)).toBe(true);
  });

  it("a plan past its last day is archived", () => {
    expect(isPlanArchived(plan({ startedAt: new Date(2026, 6, 1), targetDays: 10 }), now)).toBe(true);
  });

  it("a plan still feeding is not", () => {
    expect(isPlanArchived(plan({ startedAt: new Date(2026, 6, 18), targetDays: 10 }), now)).toBe(false);
  });

  it("a plan starting later is not", () => {
    expect(isPlanArchived(plan({ startedAt: new Date(2026, 6, 26), targetDays: 10 }), now)).toBe(false);
  });

  it("a plan with no start day is not", () => {
    expect(isPlanArchived(plan({ startedAt: null }), now)).toBe(false);
  });

  it("the last day still counts as active", () => {
    expect(isPlanArchived(plan({ startedAt: new Date(2026, 6, 11), targetDays: 10 }), now)).toBe(false);
  });
});

describe("stockedDaysLeft", () => {
  const start = new Date(2026, 8, 13);
  const daily = 500;

  it("is zero when a plan exists but nothing has been bought", () => {
    // The case that prompted this: a plan is made, the shop hasn't happened,
    // and the counter used to read the plan's remaining window instead of the
    // food in the house.
    expect(stockedDaysLeft(start, 14, daily, 0, start)).toBe(0);
  });

  it("counts the days the purchases actually cover", () => {
    expect(stockedDaysLeft(start, 14, daily, 4000, start)).toBe(8);
  });

  it("never promises more days than the plan is long", () => {
    expect(stockedDaysLeft(start, 5, daily, 100_000, start)).toBe(5);
  });

  it("shows the full length for a plan that hasn't started yet", () => {
    // A 10-day plan bought in full, starting in a week, is still 10 days of food.
    const future = new Date(2026, 8, 20);
    expect(stockedDaysLeft(future, 10, daily, 5000, start)).toBe(10);
  });

  it("subtracts the days already eaten", () => {
    const dayFour = new Date(2026, 8, 16);
    expect(stockedDaysLeft(start, 14, daily, 4000, dayFour)).toBe(5);
  });

  it("agrees with the stretch the calendar fills", () => {
    const bought = 4000;
    const days = stockedDaysLeft(start, 14, daily, bought, start);
    const window = stockedWindow(start, 14, daily, bought, start);
    expect(window).not.toBeNull();
    const span =
      Math.round((window!.to.getTime() - window!.from.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    expect(span).toBe(days);
  });
});

describe("daysOfFoodLeft", () => {
  const start = new Date(2026, 8, 13);
  const plan = { startedAt: start, targetDays: 14, dailyGramsSnapshot: 500 };

  it("reads the plan's purchases when a plan has started", () => {
    // The tracker says zero; the plan has 8 days bought. The plan wins, on
    // every screen, which is the point of routing both through here.
    expect(daysOfFoodLeft(plan, 4000, 0, start)).toBe(8);
  });

  it("falls back to the stock tracker without a plan", () => {
    expect(daysOfFoodLeft(null, 0, 5, start)).toBe(5);
  });

  it("falls back to the stock tracker for a plan with no start date", () => {
    expect(daysOfFoodLeft({ ...plan, startedAt: null }, 4000, 3, start)).toBe(3);
  });

  it("is null when nothing is known at all", () => {
    expect(daysOfFoodLeft(null, 0, null, start)).toBeNull();
  });
});
