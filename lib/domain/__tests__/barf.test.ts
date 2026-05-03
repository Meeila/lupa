import { calculateBarf, compositionFor } from "../barf";

const TODAY = new Date("2026-05-03T12:00:00Z");

describe("dailyPercent — adult dog activity bands", () => {
  const base = {
    species: "dog" as const,
    weightG: 20_000,
    birthdate: "2020-01-01",
    feedsBones: true,
    hasVeggies: true,
    now: TODAY,
  };

  it("sedentary uses 2%", () => {
    const r = calculateBarf({ ...base, activityLevel: "sedentary" });
    expect(r.percent).toBeCloseTo(0.02);
    expect(r.dailyGrams).toBe(400);
  });

  it("moderate uses 2.5%", () => {
    const r = calculateBarf({ ...base, activityLevel: "moderate" });
    expect(r.percent).toBeCloseTo(0.025);
    expect(r.dailyGrams).toBe(500);
  });

  it("active uses 3%", () => {
    const r = calculateBarf({ ...base, activityLevel: "active" });
    expect(r.percent).toBeCloseTo(0.03);
    expect(r.dailyGrams).toBe(600);
  });

  it("weight_loss uses 1.5%", () => {
    const r = calculateBarf({ ...base, activityLevel: "weight_loss" });
    expect(r.dailyGrams).toBe(300);
  });

  it("weight_gain uses 4%", () => {
    const r = calculateBarf({ ...base, activityLevel: "weight_gain" });
    expect(r.dailyGrams).toBe(800);
  });
});

describe("dailyPercent — puppy dog age bands", () => {
  const base = {
    species: "dog" as const,
    weightG: 5_000,
    activityLevel: "moderate" as const,
    feedsBones: true,
    hasVeggies: true,
    now: TODAY,
  };

  it("under 4 months: 9%", () => {
    const r = calculateBarf({ ...base, birthdate: "2026-02-15" });
    expect(r.isPuppy).toBe(true);
    expect(r.percent).toBeCloseTo(0.09);
  });

  it("4–6 months: 7%", () => {
    const r = calculateBarf({ ...base, birthdate: "2025-12-01" });
    expect(r.isPuppy).toBe(true);
    expect(r.percent).toBeCloseTo(0.07);
  });

  it("6–12 months: 5%", () => {
    const r = calculateBarf({ ...base, birthdate: "2025-09-01" });
    expect(r.isPuppy).toBe(true);
    expect(r.percent).toBeCloseTo(0.05);
  });

  it("12+ months falls back to adult activity table", () => {
    const r = calculateBarf({ ...base, birthdate: "2025-04-01" });
    expect(r.isPuppy).toBe(false);
    expect(r.percent).toBeCloseTo(0.025);
  });
});

describe("dailyPercent — cats", () => {
  const base = {
    species: "cat" as const,
    weightG: 4_000,
    feedsBones: true,
    hasVeggies: false,
    now: TODAY,
  };

  it("kitten under 12 months uses 6%", () => {
    const r = calculateBarf({
      ...base,
      birthdate: "2025-08-01",
      activityLevel: "moderate",
    });
    expect(r.isPuppy).toBe(true);
    expect(r.dailyGrams).toBe(240);
  });

  it("adult cat moderate uses 3%", () => {
    const r = calculateBarf({
      ...base,
      birthdate: "2020-01-01",
      activityLevel: "moderate",
    });
    expect(r.percent).toBeCloseTo(0.03);
    expect(r.dailyGrams).toBe(120);
  });
});

describe("composition — dog default 50/15/15/5/5/10", () => {
  it("with bones and veggies", () => {
    const c = compositionFor("dog", true, true);
    expect(c).toEqual({
      muscle: 0.5,
      bone: 0.15,
      organs: 0.15,
      liver: 0.05,
      fruits: 0.05,
      veg: 0.1,
    });
  });

  it("without bones rolls bone % into muscle", () => {
    const c = compositionFor("dog", false, true);
    expect(c.muscle).toBeCloseTo(0.65);
    expect(c.bone).toBe(0);
    expect(c.organs).toBeCloseTo(0.15);
    expect(c.veg).toBeCloseTo(0.1);
  });

  it("without veggies rolls veg % into muscle", () => {
    const c = compositionFor("dog", true, false);
    expect(c.muscle).toBeCloseTo(0.6);
    expect(c.bone).toBeCloseTo(0.15);
    expect(c.veg).toBe(0);
  });

  it("without bones AND without veggies rolls both into muscle (75%)", () => {
    const c = compositionFor("dog", false, false);
    expect(c.muscle).toBeCloseTo(0.75);
    expect(c.bone).toBe(0);
    expect(c.veg).toBe(0);
    expect(c.organs).toBeCloseTo(0.15);
    expect(c.liver).toBeCloseTo(0.05);
    expect(c.fruits).toBeCloseTo(0.05);
  });

  it("all categories sum to 1.0 in every flag combination", () => {
    for (const bones of [true, false]) {
      for (const veggies of [true, false]) {
        const c = compositionFor("dog", bones, veggies);
        const sum = c.muscle + c.bone + c.organs + c.liver + c.fruits + c.veg;
        expect(sum).toBeCloseTo(1.0);
      }
    }
  });
});

describe("composition — cats", () => {
  it("default 80/10/5/5", () => {
    const c = compositionFor("cat", true, false);
    expect(c.muscle).toBeCloseTo(0.8);
    expect(c.bone).toBeCloseTo(0.1);
    expect(c.organs).toBeCloseTo(0.05);
    expect(c.liver).toBeCloseTo(0.05);
  });

  it("cat without bones rolls into muscle", () => {
    const c = compositionFor("cat", false, false);
    expect(c.muscle).toBeCloseTo(0.9);
    expect(c.bone).toBe(0);
  });
});

describe("calculateBarf — breakdown grams", () => {
  it("dog default produces gram amounts that sum to roughly the daily total", () => {
    const r = calculateBarf({
      species: "dog",
      weightG: 20_000,
      birthdate: "2020-01-01",
      activityLevel: "moderate",
      feedsBones: true,
      hasVeggies: true,
      now: TODAY,
    });
    expect(r.dailyGrams).toBe(500);
    const sum =
      r.breakdown.muscle +
      r.breakdown.bone +
      r.breakdown.organs +
      r.breakdown.liver +
      r.breakdown.fruits +
      r.breakdown.veg;
    expect(Math.abs(sum - r.dailyGrams)).toBeLessThanOrEqual(2); // rounding tolerance
    expect(r.breakdown.muscle).toBe(250);
    expect(r.breakdown.bone).toBe(75);
    expect(r.breakdown.veg).toBe(50);
  });

  it("override short-circuits the percentage and still produces breakdown", () => {
    const r = calculateBarf({
      species: "dog",
      weightG: 20_000,
      birthdate: "2020-01-01",
      activityLevel: "moderate",
      feedsBones: true,
      hasVeggies: true,
      override: 600,
      now: TODAY,
    });
    expect(r.dailyGrams).toBe(600);
    expect(r.breakdown.muscle).toBe(300); // 50% of 600
  });

  it("totalForDays multiplies daily by number of days", () => {
    const r = calculateBarf({
      species: "dog",
      weightG: 20_000,
      birthdate: "2020-01-01",
      activityLevel: "moderate",
      feedsBones: true,
      hasVeggies: true,
      now: TODAY,
    });
    expect(r.totalForDays(7)).toBe(3500);
  });
});
