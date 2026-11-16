import * as Notifications from "expo-notifications";

import i18n from "../i18n";
import { formatDate } from "../i18n/dates";

/**
 * Schedules the low-stock reminder, or returns null when it can't be.
 *
 * A reminder is a convenience on top of the stock figures, never a condition
 * of them. With notifications switched off, iOS rejects the request outright
 * ("Source is not authorized"), and that rejection used to escape through the
 * stock recompute into the purchase form — which then reported "couldn't
 * save" for purchases it had already saved, and doubled them on the retry.
 * So: no permission means no reminder, quietly, and any other failure to
 * schedule is swallowed the same way.
 */
export async function scheduleStockNotif(
  petId: number,
  petName: string,
  runoutDate: Date,
  triggerAt: Date,
): Promise<string | null> {
  try {
    const permission = await Notifications.getPermissionsAsync();
    if (permission.status !== "granted") return null;

    return await Notifications.scheduleNotificationAsync({
      content: {
        // Scheduled ahead of time, so the text is frozen in whatever language is
        // active now. A language change reschedules (see useAppLanguage), and
        // every foreground recompute rewrites these anyway.
        title: i18n.t("notifications.runningLowTitle", { name: petName }),
        body: i18n.t("notifications.runningLowBody", {
          date: formatDate(runoutDate, "weekdayDayMonth"),
        }),
        data: { type: "stock", petId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerAt,
      },
    });
  } catch {
    return null;
  }
}

export async function cancelStockNotif(notifId: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(notifId);
  } catch {
    // already fired or unknown — safe to ignore
  }
}

export function configureNotificationHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}
