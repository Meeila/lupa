import { Stack } from "expo-router";

export default function LogLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: "#fafafa" },
        contentStyle: { backgroundColor: "#fafafa" },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Health log" }} />
      <Stack.Screen name="new" options={{ title: "New entry", presentation: "modal" }} />
    </Stack>
  );
}
