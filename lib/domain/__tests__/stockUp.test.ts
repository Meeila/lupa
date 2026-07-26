import type { StockUpPlan } from "../../db/schema";
import {
  activePlan,
  computeTargets,
  isPlanFeeding,
  leftoverFromPlans,
  planProgress,
  planSchedule,
  planWindow,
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

describe("leftoverFromPlans", () => {
  it("returns per-plan surplus only — a deficit plan doesn't mask another plan's surplus", () => {
    // Plan A: under-bought (deficit)
    const planA = plan({ id: 1, targetMuscleG: 2000 });
    const totalsA = { muscleG: 1500, boneG: 525, organsG: 525, liverG: 175, vegG: 350, fruitsG: 175 };
    // Plan B: over-bought (300g muscle surplus)
    const planB = plan({ id: 2, targetMuscleG: 1750 });
    const totalsB = { muscleG: 2050, boneG: 525, organsG: 525, liverG: 175, vegG: 350, fruitsG: 175 };

    const totals = new Map([
      [1, totalsA],
      [2, totalsB],
    ]);
    const leftover = leftoverFromPlans([planA, planB], totals);
    expect(leftover.muscleG).toBe(300);
    expect(leftover.boneG).toBe(0);
  });

  it("a plan exactly meeting targets contributes nothing", () => {
    const p = plan();
    const totals = new Map([
      [1, { muscleG: 1750, boneG: 525, organsG: 525, liverG: 175, vegG: 350, fruitsG: 175 }],
    ]);
    const leftover = leftoverFromPlans([p], totals);
    expect(leftover).toEqual({
      muscleG: 0,
      boneG: 0,
      organsG: 0,
      liverG: 0,
      vegG: 0,
      fruitsG: 0,
    });
  });

  it("missing totals for a plan are treated as zero contribution", () => {
    const p = plan();
    const leftover = leftoverFromPlans([p], new Map());
    expect(leftover.muscleG).toBe(0);
  });

  it("sums surplus across multiple over-bought plans, component by component", () => {
    const planA = plan({ id: 1, targetBoneG: 500 });
    const planB = plan({ id: 2, targetBoneG: 500 });
    const totals = new Map([
      [1, { muscleG: 1750, boneG: 600, organsG: 525, liverG: 175, vegG: 350, fruitsG: 175 }],
      [2, { muscleG: 1750, boneG: 700, organsG: 525, liverG: 175, vegG: 350, fruitsG: 175 }],
    ]);
    const leftover = leftoverFromPlans([planA, planB], totals);
    expect(leftover.boneG).toBe(300); // 100 + 200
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
