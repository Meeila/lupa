import * as Notifications from "expo-notifications";
import { format } from "date-fns";

export async function scheduleStockNotif(
  petId: number,
  petName: string,
  runoutDate: Date,
  triggerAt: Date,
): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title: `${petName} is running low`,
      body: `Stock runs out ${format(runoutDate, "EEE, MMM d")}. Time to restock.`,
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
