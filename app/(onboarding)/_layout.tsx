import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: "#fafafa" },
        headerTitle: "",
        headerBackTitle: "Back",
        contentStyle: { backgroundColor: "#fafafa" },
      }}
    />
  );
}
