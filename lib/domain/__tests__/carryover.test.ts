import {
  applyCarryover,
  componentBalance,
  describeCarryover,
  isSignificant,
  planAdjustment,
  ZERO_CARRYOVER,
} from "../carryover";
import { ROW_LABEL, type Targets } from "../stockUp";

const targets = (over?: Partial<Targets>): Targets => ({
  muscleG: 2000,
  boneG: 600,
  organsG: 600,
  liverG: 200,
  vegG: 400,
  fruitsG: 200,
  ...over,
});

describe("componentBalance", () => {
  it("is zero when you bought exactly the targets", () => {
    expect(componentBalance(targets(), targets())).toEqual(ZERO_CARRYOVER);
  });

  it("reads negative where you over-bought and positive where you under-bought", () => {
    // The case that prompted this: heavy on meat, light on bone.
    const bought = { ...targets(), muscleG: 2800, boneG: 200 };
    const balance = componentBalance(targets(), bought);
    expect(balance.muscleG).toBe(-800); // buy 800 g less muscle next time
    expect(balance.boneG).toBe(400); // buy 400 g more bone next time
    expect(balance.liverG).toBe(0);
  });
});

describe("isSignificant", () => {
  it("ignores rounding-sized differences", () => {
    expect(isSignificant({ ...ZERO_CARRYOVER, boneG: 20 })).toBe(false);
  });

  it("flags a real imbalance in either direction", () => {
    expect(isSignificant({ ...ZERO_CARRYOVER, boneG: 400 })).toBe(true);
    expect(isSignificant({ ...ZERO_CARRYOVER, muscleG: -800 })).toBe(true);
  });

  it("is false for a balanced plan", () => {
    expect(isSignificant(ZERO_CARRYOVER)).toBe(false);
  });
});

describe("applyCarryover", () => {
  it("moves the next plan's targets to compensate", () => {
    const next = applyCarryover(targets(), { ...ZERO_CARRYOVER, muscleG: -800, boneG: 400 });
    expect(next.muscleG).toBe(1200); // 2000 − 800
    expect(next.boneG).toBe(1000); // 600 + 400
    expect(next.liverG).toBe(200); // untouched
  });

  it("never produces a negative shopping list", () => {
    // A surplus larger than the whole next target means "buy none", not "buy −400 g".
    const next = applyCarryover(targets({ muscleG: 500 }), { ...ZERO_CARRYOVER, muscleG: -900 });
    expect(next.muscleG).toBe(0);
  });

  it("leaves targets alone when there's nothing to carry", () => {
    expect(applyCarryover(targets(), ZERO_CARRYOVER)).toEqual(targets());
  });

  it("round-trips: correcting an imbalance restores the intended total", () => {
    const planned = targets();
    const bought = { ...planned, muscleG: 2800, boneG: 200 };
    const carry = componentBalance(planned, bought);
    const next = applyCarryover(planned, carry);
    // Across the two plans you end up with two plans' worth of each component.
    expect(bought.muscleG + next.muscleG).toBe(planned.muscleG * 2);
    expect(bought.boneG + next.boneG).toBe(planned.boneG * 2);
  });
});

describe("describeCarryover", () => {
  it("lists the biggest difference first, with direction", () => {
    const text = describeCarryover({ ...ZERO_CARRYOVER, muscleG: -800, boneG: 400 }, ROW_LABEL);
    expect(text.startsWith("−800 g")).toBe(true);
    expect(text).toContain("+400 g");
  });

  it("omits differences too small to matter", () => {
    expect(describeCarryover({ ...ZERO_CARRYOVER, boneG: 10 }, ROW_LABEL)).toBe("");
  });
});

describe("planAdjustment", () => {
  const dailyGrams = 500;
  const days = 8; // 8 × 500 = 4000 g, matching targets() below

  const balanced = (): Targets => ({
    muscleG: 2000, boneG: 600, organsG: 600, liverG: 200, vegG: 400, fruitsG: 200,
  });

  it("offers a new day count when the total bought implies one", () => {
    const bought = { ...balanced(), muscleG: 4000 }; // 6000 g total → 12 days
    const r = planAdjustment(balanced(), bought, days, dailyGrams);
    expect(r.type).toBe("days");
    if (r.type === "days") expect(r.newDays).toBe(12);
  });

  it("offers to balance when the total is right but the mix is wrong", () => {
    // Right kilos, wrong kilos: heavy on meat, light on bone, same 4000 g total.
    const bought = { ...balanced(), muscleG: 2600, boneG: 0 };
    const r = planAdjustment(balanced(), bought, days, dailyGrams);
    expect(r.type).toBe("balance");
    if (r.type === "balance") {
      expect(r.balance.muscleG).toBe(-600);
      expect(r.balance.boneG).toBe(600);
    }
  });

  it("does nothing when the plan is on target in both length and mix", () => {
    expect(planAdjustment(balanced(), balanced(), days, dailyGrams).type).toBe("none");
  });

  it("still offers to balance a slight overbuy that rounds to the same day count", () => {
    // 100 g over — under a day's worth, so the day count is unchanged, but it
    // used to dead-end here with "already accurate".
    const bought = { ...balanced(), muscleG: 2100 };
    expect(planAdjustment(balanced(), bought, days, dailyGrams).type).toBe("balance");
  });

  it("does nothing before any purchases are logged", () => {
    const empty = { muscleG: 0, boneG: 0, organsG: 0, liverG: 0, vegG: 0, fruitsG: 0 };
    expect(planAdjustment(balanced(), empty, days, dailyGrams).type).toBe("none");
  });
});
