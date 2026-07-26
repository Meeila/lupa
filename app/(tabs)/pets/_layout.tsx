import { Stack } from "expo-router";

export default function PetsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: "#fff7ec" },
        contentStyle: { backgroundColor: "#fff7ec" },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Profile", headerShown: false }} />
      <Stack.Screen name="[id]/index" options={{ title: "" }} />
      <Stack.Screen name="[id]/edit" options={{ title: "Edit" }} />
    </Stack>
  );
}
