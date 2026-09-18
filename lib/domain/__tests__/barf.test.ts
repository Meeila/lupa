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

  it("moderate + weight loss keeps the old 1.5%", () => {
    const r = calculateBarf({ ...base, activityLevel: "moderate", weightGoal: "weight_loss" });
    expect(r.dailyGrams).toBe(300);
  });

  it("moderate + weight gain keeps the old 4%", () => {
    const r = calculateBarf({ ...base, activityLevel: "moderate", weightGoal: "weight_gain" });
    expect(r.dailyGrams).toBe(800);
  });
});

describe("dailyPercent — activity and weight goal combine", () => {
  const dog = {
    species: "dog" as const,
    weightG: 20_000,
    birthdate: "2020-01-01",
    feedsBones: true,
    hasVeggies: true,
    now: TODAY,
  };
  const cat = { ...dog, species: "cat" as const, weightG: 4_000 };

  it("low activity + weight loss is allowed, and floors at 1.5% for dogs", () => {
    const r = calculateBarf({ ...dog, activityLevel: "sedentary", weightGoal: "weight_loss" });
    expect(r.percent).toBe(0.015);
  });

  it("high activity + weight loss still eats less than high activity alone", () => {
    const loss = calculateBarf({ ...dog, activityLevel: "active", weightGoal: "weight_loss" });
    const keep = calculateBarf({ ...dog, activityLevel: "active" });
    expect(loss.percent).toBe(0.02);
    expect(loss.dailyGrams).toBeLessThan(keep.dailyGrams);
  });

  it("gain shifts up and caps at 4% for dogs", () => {
    expect(
      calculateBarf({ ...dog, activityLevel: "sedentary", weightGoal: "weight_gain" }).percent,
    ).toBe(0.035);
    expect(
      calculateBarf({ ...dog, activityLevel: "active", weightGoal: "weight_gain" }).percent,
    ).toBe(0.04);
  });

  it("cats never drop below 2% on a diet", () => {
    expect(
      calculateBarf({ ...cat, activityLevel: "sedentary", weightGoal: "weight_loss" }).percent,
    ).toBe(0.02);
    expect(
      calculateBarf({ ...cat, activityLevel: "active", weightGoal: "weight_loss" }).percent,
    ).toBe(0.03);
  });

  it("missing goal means maintain", () => {
    expect(calculateBarf({ ...dog, activityLevel: "active" }).percent).toBe(0.03);
  });

  it("puppies ignore the goal", () => {
    const pup = { ...dog, birthdate: "2026-02-15", activityLevel: "moderate" as const };
    expect(calculateBarf({ ...pup, weightGoal: "weight_loss" }).percent).toBeCloseTo(0.09);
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

  it("6–8 months: 5%", () => {
    const r = calculateBarf({ ...base, birthdate: "2025-11-01" });
    expect(r.isPuppy).toBe(true);
    expect(r.ageMonths).toBeGreaterThanOrEqual(6);
    expect(r.ageMonths).toBeLessThan(8);
    expect(r.percent).toBeCloseTo(0.05);
  });

  it("8–12 months: 3.5%", () => {
    const r = calculateBarf({ ...base, birthdate: "2025-09-01" });
    expect(r.isPuppy).toBe(true);
    expect(r.ageMonths).toBeGreaterThanOrEqual(8);
    expect(r.ageMonths).toBeLessThan(12);
    expect(r.percent).toBeCloseTo(0.035);
  });

  it("12+ months falls back to adult activity table", () => {
    const r = calculateBarf({ ...base, birthdate: "2025-04-01" });
    expect(r.isPuppy).toBe(false);
    expect(r.percent).toBeCloseTo(0.025);
  });
});

describe("composition — puppies use puppy ratios", () => {
  it("under 12 months uses 63/16/8/4/3/6", () => {
    const r = calculateBarf({
      species: "dog",
      weightG: 5_000,
      birthdate: "2025-11-01", // 6 months on TODAY
      activityLevel: "moderate",
      feedsBones: true,
      hasVeggies: true,
      now: TODAY,
    });
    expect(r.isPuppy).toBe(true);
    // daily = 5000 * 0.05 = 250
    expect(r.dailyGrams).toBe(250);
    // ratios are 0.63 / 0.16 / 0.08 / 0.04 / 0.03 / 0.06 — all sum to 250 with rounding
    expect(r.breakdown.muscle).toBe(158); // 0.63 * 250 = 157.5 → 158
    expect(r.breakdown.bone).toBe(40); // 0.16 * 250 = 40
    expect(r.breakdown.organs).toBe(20); // 0.08 * 250 = 20
    expect(r.breakdown.liver).toBe(10); // 0.04 * 250 = 10
    expect(r.breakdown.fruits).toBe(8); // 0.03 * 250 = 7.5 → 8
    expect(r.breakdown.veg).toBe(15); // 0.06 * 250 = 15
  });

  it("12+ months uses the adult 50/15/15/5/5/10 ratio", () => {
    const r = calculateBarf({
      species: "dog",
      weightG: 20_000,
      birthdate: "2020-01-01",
      activityLevel: "moderate",
      feedsBones: true,
      hasVeggies: true,
      now: TODAY,
    });
    expect(r.isPuppy).toBe(false);
    expect(r.breakdown.muscle).toBe(250);
    expect(r.breakdown.bone).toBe(75);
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
