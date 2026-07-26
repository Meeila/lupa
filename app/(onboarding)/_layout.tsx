import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: "#fff7ec" },
        headerTitle: "",
        headerBackTitle: "Back",
        contentStyle: { backgroundColor: "#fff7ec" },
      }}
    />
  );
}
