import { router } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from "react-native";
import type { PetWithProfile } from "../../../lib/db/queries/pets";
import { calculateBarf, parseCompositionOverride } from "../../../lib/domain/barf";
import { usePets } from "../../../lib/hooks/usePets";
import { useOnboardingStore } from "../../../lib/store/onboarding";
import { Button } from "../../../lib/ui/Button";
import { Card } from "../../../lib/ui/Card";
import { PhotoAvatar } from "../../../lib/ui/PhotoAvatar";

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
        renderItem={({ item }) => <PetRow pet={item} />}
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

function PetRow({ pet }: { pet: PetWithProfile }) {
  const calc = useMemo(
    () =>
      calculateBarf({
        species: pet.species,
        weightG: pet.weightG,
        birthdate: pet.birthdate,
        activityLevel: pet.activityLevel,
        feedsBones: pet.profile.feedsBones,
        hasVeggies: pet.profile.hasVeggies,
        override: pet.profile.dailyGramsOverride,
        percentOverride: pet.profile.percentOverride,
        compositionOverride: parseCompositionOverride(pet.profile.compositionOverride),
      }),
    [pet],
  );

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => router.push(`/(tabs)/pets/${pet.id}` as any)}
    >
      <Card className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-3 flex-1">
          <PhotoAvatar uri={pet.photoUri} species={pet.species} size="md" />
          <View className="flex-1">
            <Text className="text-base font-semibold text-ink">{pet.name}</Text>
            <Text className="text-xs capitalize text-muted">
              {calc.dailyGrams} g/day · {pet.activityLevel.replace("_", " ")}
            </Text>
          </View>
        </View>
        <Text className="text-muted">›</Text>
      </Card>
    </TouchableOpacity>
  );
}
