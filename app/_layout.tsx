import "../global.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef } from "react";
import { ActivityIndicator, AppState, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { db } from "../lib/db/client";
import { listActivePets } from "../lib/db/queries/pets";
import { recomputeAllPets } from "../lib/domain/stock";
import { configureNotificationHandler } from "../lib/notifications/scheduler";
import migrations from "../lib/db/migrations/migrations";
import colors from "../lib/ui/colors";
import { useTranslation } from "react-i18next";
import { useAppLanguage } from "../lib/i18n/useAppLanguage";

configureNotificationHandler();

function LanguageSync() {
  useAppLanguage();
  return null;
}

export default function RootLayout() {
  const { t } = useTranslation();
  const queryClient = useMemo(() => new QueryClient(), []);

  const { success, error } = useMigrations(db, migrations);
  const router = useRouter();
  const responseSub = useRef<Notifications.Subscription | null>(null);

  useEffect(() => {
    if (!success) return;
    void rehydrateStock();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void rehydrateStock();
    });
    return () => sub.remove();
  }, [success]);

  useEffect(() => {
    responseSub.current = Notifications.addNotificationResponseReceivedListener((event) => {
      const data = event.notification.request.content.data as { type?: string; petId?: number };
      if (data?.type === "stock") {
        router.push((data.petId ? `/purchase/add?petId=${data.petId}` : "/purchase/add") as any);
      }
    });
    return () => responseSub.current?.remove();
  }, [router]);

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <Text className="text-sm text-bad text-center">
          Database migration failed: {error.message}
        </Text>
      </View>
    );
  }
  if (!success) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <LanguageSync />
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerShadowVisible: false,
              // iOS labels the back button with the previous screen's title,
              // which for anything opened from a tab is the route group "(tabs)".
              headerBackButtonDisplayMode: "minimal",
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="purchase/new"
              options={{ presentation: "modal", title: t("screens.logPurchase") }}
            />
            <Stack.Screen
              name="portion/[petId]"
              options={{ presentation: "modal", title: t("screens.dailyPortion") }}
            />
            <Stack.Screen
              name="purchase/add"
              options={{ presentation: "modal", title: t("addPurchases.title") }}
            />
            <Stack.Screen
              name="stock-up/new"
              options={{ presentation: "modal", title: t("screens.planStockUp") }}
            />
            <Stack.Screen
              name="stock-up/[id]"
              options={{ title: t("screens.stockUp") }}
            />
          </Stack>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

async function rehydrateStock() {
  try {
    const pets = await listActivePets();
    if (!pets.length) return;
    await recomputeAllPets(pets.map((p) => p.id));
  } catch (e) {
    console.warn("rehydrateStock failed", e);
  }
}
