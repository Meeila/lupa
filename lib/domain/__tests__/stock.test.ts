import { scheduledTriggerFor, snapshotFromInputs } from "../runout";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

describe("snapshotFromInputs", () => {
  it("computes runout, days remaining, and current grams from a fresh purchase", () => {
    const purchasedAt = new Date("2026-05-01T08:00:00Z");
    const now = new Date("2026-05-03T08:00:00Z"); // 2 days later
    const snap = snapshotFromInputs({
      dailyGrams: 500,
      purchaseGrams: 3500, // 7 days' worth
      purchasedAt,
      now,
    });
    expect(snap.currentGrams).toBe(2500); // 3500 − 1000 consumed
    expect(snap.daysLeft).toBe(5);
    expect(snap.runoutDate.getTime()).toBe(purchasedAt.getTime() + 7 * MS_PER_DAY);
  });

  it("clamps current grams at zero when stock is exhausted", () => {
    const purchasedAt = new Date("2026-04-15T08:00:00Z");
    const now = new Date("2026-05-03T08:00:00Z"); // 18 days later
    const snap = snapshotFromInputs({
      dailyGrams: 500,
      purchaseGrams: 3500,
      purchasedAt,
      now,
    });
    expect(snap.currentGrams).toBe(0);
    expect(snap.daysLeft).toBe(0);
  });

  it("with no time elapsed the full purchase is current stock", () => {
    const purchasedAt = new Date("2026-05-03T08:00:00Z");
    const snap = snapshotFromInputs({
      dailyGrams: 500,
      purchaseGrams: 3500,
      purchasedAt,
      now: purchasedAt,
    });
    expect(snap.currentGrams).toBe(3500);
    expect(snap.daysLeft).toBe(7);
  });
});

describe("scheduledTriggerFor", () => {
  it("subtracts lead days and pins the hour to local wall-clock", () => {
    const runout = new Date("2026-05-10T18:42:00");
    const trigger = scheduledTriggerFor(runout, 3, 9);
    expect(trigger.getDate()).toBe(7);
    expect(trigger.getMonth()).toBe(4); // May
    expect(trigger.getHours()).toBe(9);
    expect(trigger.getMinutes()).toBe(0);
  });

  it("zero lead days fires on the runout day at the configured hour", () => {
    const runout = new Date("2026-05-10T18:42:00");
    const trigger = scheduledTriggerFor(runout, 0, 9);
    expect(trigger.getDate()).toBe(10);
    expect(trigger.getHours()).toBe(9);
  });
});
