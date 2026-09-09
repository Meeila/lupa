import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import colors from "../../../lib/ui/colors";

export default function PetsLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: t("tabs.profile"), headerShown: false }} />
      <Stack.Screen name="[id]/index" options={{ title: "" }} />
      <Stack.Screen name="[id]/edit" options={{ title: t("common.edit") }} />
    </Stack>
  );
}
