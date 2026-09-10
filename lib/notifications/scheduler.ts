import * as Notifications from "expo-notifications";

import i18n from "../i18n";
import { formatDate } from "../i18n/dates";

export async function scheduleStockNotif(
  petId: number,
  petName: string,
  runoutDate: Date,
  triggerAt: Date,
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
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
