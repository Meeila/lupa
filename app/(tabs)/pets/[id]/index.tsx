import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";
import { archivePet } from "../../../../lib/db/queries/pets";
import { calculateBarf, COMPONENT_LABEL, type Component } from "../../../../lib/domain/barf";
import { usePet } from "../../../../lib/hooks/usePets";
import { useStock } from "../../../../lib/hooks/useStock";
import { Button } from "../../../../lib/ui/Button";
import { Card } from "../../../../lib/ui/Card";
import { Pill } from "../../../../lib/ui/Pill";

export default function PetDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const petId = Number(id);
  const pet = usePet(petId);
  const stock = useStock(petId);

  const calc = useMemo(() => {
    if (!pet.data) return null;
    return calculateBarf({
      species: pet.data.species,
      weightG: pet.data.weightG,
      birthdate: pet.data.birthdate,
      activityLevel: pet.data.activityLevel,
      feedsBones: pet.data.profile.feedsBones,
      hasVeggies: pet.data.profile.hasVeggies,
      override: pet.data.profile.dailyGramsOverride,
    });
  }, [pet.data]);

  if (pet.isLoading || !pet.data) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }
  const data = pet.data;

  return (
    <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
      <View className="gap-1">
        <Text className="text-3xl font-bold text-ink">
          {data.species === "dog" ? "🐶" : "🐱"} {data.name}
        </Text>
        <Text className="text-sm capitalize text-muted">
          {(data.weightG / 1000).toFixed(2)} kg · {data.activityLevel.replace("_", " ")} · born {data.birthdate}
        </Text>
      </View>

      {calc && (
        <Card className="gap-2">
          <Text className="text-xs uppercase tracking-wider text-muted">Daily portion</Text>
          <Text className="text-3xl font-bold text-ink">{calc.dailyGrams} g/day</Text>
          {data.profile.dailyGramsOverride && (
            <Pill label="Manual override" tone="neutral" />
          )}
        </Card>
      )}

      {calc && (
        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">Composition</Text>
          {(["muscle", "bone", "organs", "liver", "fruits", "veg"] as Component[])
            .filter((k) => calc.breakdown[k] > 0)
            .map((k) => (
              <View key={k} className="flex-row items-center justify-between">
                <Text className="text-sm text-ink">{COMPONENT_LABEL[k]}</Text>
                <Text className="text-sm font-medium text-ink">{calc.breakdown[k]} g</Text>
              </View>
            ))}
        </Card>
      )}

      {stock.data && (
        <Card className="gap-1">
          <Text className="text-sm font-semibold text-ink">Stock</Text>
          <Text className="text-sm text-ink">
            {(stock.data.currentGrams / 1000).toFixed(2)} kg remaining
            {stock.data.daysLeft != null ? ` · ${stock.data.daysLeft} days left` : ""}
          </Text>
        </Card>
      )}

      <Button label="Edit pet" variant="secondary" onPress={() => router.push(`/(tabs)/pets/${data.id}/edit` as any)} />
      <Button
        label="Archive pet"
        variant="danger"
        onPress={() =>
          Alert.alert("Archive pet?", "Their data stays, but they'll be hidden and notifications will stop.", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Archive",
              style: "destructive",
              onPress: async () => {
                await archivePet(data.id);
                router.back();
              },
            },
          ])
        }
      />
    </ScrollView>
  );
}
