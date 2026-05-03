import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") return true;
  if (!current.canAskAgain) return false;

  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });

  if (Platform.OS === "android" && requested.status === "granted") {
    await Notifications.setNotificationChannelAsync("stock-runout", {
      name: "Stock runout reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  return requested.status === "granted";
}
