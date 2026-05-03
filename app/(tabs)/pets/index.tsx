import { router } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { useOnboardingStore } from "../../../lib/store/onboarding";
import { usePets } from "../../../lib/hooks/usePets";
import { Button } from "../../../lib/ui/Button";
import { Card } from "../../../lib/ui/Card";

export default function PetsIndex() {
  const pets = usePets();
  const reset = useOnboardingStore((s) => s.reset);

  if (pets.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-bg p-4">
      <FlatList
        data={pets.data ?? []}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/(tabs)/pets/${item.id}` as any)}>
            <Card className="flex-row items-center justify-between">
              <View>
                <Text className="text-base font-semibold text-ink">
                  {item.species === "dog" ? "🐶" : "🐱"} {item.name}
                </Text>
                <Text className="text-xs text-muted capitalize">
                  {(item.weightG / 1000).toFixed(2)} kg · {item.activityLevel.replace("_", " ")}
                </Text>
              </View>
              <Text className="text-muted">›</Text>
            </Card>
          </Pressable>
        )}
        ListEmptyComponent={
          <Card>
            <Text className="text-sm text-muted">No pets yet.</Text>
          </Card>
        }
      />
      <Button
        label="Add another pet"
        variant="secondary"
        onPress={() => {
          reset();
          router.push("/(onboarding)/pet/name");
        }}
      />
    </View>
  );
}
