import { Stack } from "expo-router";

export default function PetsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: "#fafafa" },
        contentStyle: { backgroundColor: "#fafafa" },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Pets" }} />
      <Stack.Screen name="[id]/index" options={{ title: "" }} />
      <Stack.Screen name="[id]/edit" options={{ title: "Edit" }} />
    </Stack>
  );
}
