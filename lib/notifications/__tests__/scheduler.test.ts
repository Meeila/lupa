const getPermissionsAsync = jest.fn();
const scheduleNotificationAsync = jest.fn();

jest.mock("expo-notifications", () => ({
  getPermissionsAsync: (...a: unknown[]) => getPermissionsAsync(...a),
  scheduleNotificationAsync: (...a: unknown[]) => scheduleNotificationAsync(...a),
  SchedulableTriggerInputTypes: { DATE: "date" },
}));
jest.mock("../../i18n", () => ({ __esModule: true, default: { t: (k: string) => k } }));
jest.mock("../../i18n/dates", () => ({ formatDate: () => "a date" }));

import { scheduleStockNotif } from "../scheduler";

const RUNOUT = new Date(2026, 10, 30);
const TRIGGER = new Date(2026, 10, 27, 9);

/**
 * A reminder is a convenience. With notifications switched off, iOS rejects
 * the request ("Source is not authorized"); that used to escape through the
 * stock recompute and tell the user their purchases had not saved when they
 * had — and the retry saved them twice.
 */
describe("scheduleStockNotif", () => {
  beforeEach(() => {
    getPermissionsAsync.mockReset();
    scheduleNotificationAsync.mockReset();
  });

  it("schedules when notifications are allowed", async () => {
    getPermissionsAsync.mockResolvedValue({ status: "granted" });
    scheduleNotificationAsync.mockResolvedValue("notif-1");
    await expect(scheduleStockNotif(1, "Lupa", RUNOUT, TRIGGER)).resolves.toBe("notif-1");
  });

  it("does not even ask iOS when notifications are denied", async () => {
    getPermissionsAsync.mockResolvedValue({ status: "denied" });
    await expect(scheduleStockNotif(1, "Lupa", RUNOUT, TRIGGER)).resolves.toBeNull();
    expect(scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("returns null rather than throwing when iOS refuses anyway", async () => {
    getPermissionsAsync.mockResolvedValue({ status: "granted" });
    scheduleNotificationAsync.mockRejectedValue(
      new Error("Failed to schedule notification, UNErrorDomain Code=2003"),
    );
    await expect(scheduleStockNotif(1, "Lupa", RUNOUT, TRIGGER)).resolves.toBeNull();
  });

  it("returns null when the permission check itself fails", async () => {
    getPermissionsAsync.mockRejectedValue(new Error("unavailable"));
    await expect(scheduleStockNotif(1, "Lupa", RUNOUT, TRIGGER)).resolves.toBeNull();
  });
});
