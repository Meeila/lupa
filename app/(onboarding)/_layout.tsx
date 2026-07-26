import { Stack } from "expo-router";
import colors from "../../lib/ui/colors";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTitle: "",
        headerBackTitle: "Back",
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}
