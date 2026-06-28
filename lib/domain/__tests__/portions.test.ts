import { dailyNeedFor, daysLeftFor, lowestDaysLeft } from "../portions";

const dog = { species: "dog" as const, birthdate: "2020-01-01" };
const puppy = { species: "dog" as const, birthdate: "2026-01-01" };
const profile = { feedsBones: true, hasVeggies: true };

describe("dailyNeedFor — adult dog defaults", () => {
  it("uses the dog 50/15/15/5/5/10 split", () => {
    const need = dailyNeedFor(dog, profile, 500);
    expect(need.muscle).toBeCloseTo(250);
    expect(need.bone).toBeCloseTo(75);
    expect(need.organs).toBeCloseTo(75);
    expect(need.liver).toBeCloseTo(25);
    expect(need.fruits).toBeCloseTo(25);
    expect(need.veg).toBeCloseTo(50);
  });

  it("rolls bones + veg into muscle when flags are off", () => {
    const need = dailyNeedFor(
      dog,
      { feedsBones: false, hasVeggies: false },
      500,
    );
    expect(need.bone).toBe(0);
    expect(need.veg).toBe(0);
    expect(need.muscle).toBeCloseTo(375); // 50% + 15% bones + 10% veg = 75%
  });
});

describe("daysLeftFor", () => {
  it("divides stock by daily need; returns null when need is zero", () => {
    const need = dailyNeedFor(dog, { feedsBones: false, hasVeggies: true }, 500);
    const stock = { muscle: 5000, bone: 1000, organs: 100, liver: 200, veg: 1000, fruits: 200 };
    const days = daysLeftFor(stock, need);
    expect(days.bone).toBeNull(); // no bones in diet → null, not 0
    expect(days.muscle).toBeCloseTo(5000 / need.muscle);
  });
});

describe("lowestDaysLeft", () => {
  it("returns the component with the smallest days-left", () => {
    const days = {
      muscle: 12,
      bone: 4,
      organs: 20,
      liver: 6,
      veg: 30,
      fruits: 15,
    };
    expect(lowestDaysLeft(days)).toEqual({ component: "bone", days: 4 });
  });

  it("ignores null components", () => {
    const days = {
      muscle: 12,
      bone: null,
      organs: 20,
      liver: 6,
      veg: null,
      fruits: 15,
    };
    expect(lowestDaysLeft(days)).toEqual({ component: "liver", days: 6 });
  });

  it("returns {null, null} when every component is null", () => {
    expect(
      lowestDaysLeft({ muscle: null, bone: null, organs: null, liver: null, veg: null, fruits: null }),
    ).toEqual({ component: null, days: null });
  });
});
