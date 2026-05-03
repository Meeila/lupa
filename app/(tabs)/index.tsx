import { router } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { recentBristolAverage } from "../../lib/db/queries/logs";
import { calculateBarf, COMPONENT_LABEL, type Component } from "../../lib/domain/barf";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePet, usePets } from "../../lib/hooks/usePets";
import { useStock } from "../../lib/hooks/useStock";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Pill } from "../../lib/ui/Pill";

export default function Today() {
  const qc = useQueryClient();
  const pets = usePets();
  const activeId = useActivePetId();
  const pet = usePet(activeId.data ?? null);
  const stock = useStock(activeId.data ?? null);

  const bristolAvg = useQuery({
    queryKey: ["bristol-7d", activeId.data],
    queryFn: () => (activeId.data ? recentBristolAverage(activeId.data, 7) : null),
    enabled: activeId.data != null,
  });

  const calc = useMemo(() => {
    if (!pet.data) return null;
    return calculateBarf({
      species: pet.data.species,
      weightG: pet.data.weightG,
      birthdate: pet.data.birthdate,
      activityLevel: pet.data.activityLevel,
      feedsBones: pet.data.profile.feedsBones,
      hasVeggies: pet.data.profile.hasVeggies,
      override: activePet.profile.dailyGramsOverride,
    });
  }, [pet.data]);

  const refreshing = pet.isFetching || stock.isFetching;
  const refetchAll = () => {
    void qc.invalidateQueries();
  };

  if (pets.isLoading || pet.isLoading || !pet.data) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }
  const activePet = pet.data;

  return (
    <ScrollView
      className="bg-bg"
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refetchAll} />}
    >
      <PetSwitcher
        pets={pets.data ?? []}
        activeId={activeId.data ?? null}
      />

      <Card className="gap-3">
        <Text className="text-xs uppercase tracking-wider text-muted">Daily portion</Text>
        <View className="flex-row items-end gap-2">
          <Text className="text-5xl font-bold text-ink">{calc?.dailyGrams ?? 0}</Text>
          <Text className="pb-2 text-base text-muted">grams</Text>
        </View>
        <View className="flex-row gap-2">
          {calc && (
            <Pill
              label={`${(calc.percent * 100).toFixed(1)}% of bodyweight`}
              tone="brand"
            />
          )}
          {calc?.isPuppy && <Pill label="Puppy band" tone="warn" />}
          {activePet.profile.dailyGramsOverride && (
            <Pill label="Manual override" tone="neutral" />
          )}
        </View>
      </Card>

      <Card className="gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-ink">Stock</Text>
          {stock.data?.daysLeft != null && (
            <Pill
              label={`${stock.data.daysLeft} day${stock.data.daysLeft === 1 ? "" : "s"} left`}
              tone={
                stock.data.daysLeft <= 3 ? "bad" : stock.data.daysLeft <= 7 ? "warn" : "good"
              }
            />
          )}
        </View>
        <View className="flex-row items-end gap-2">
          <Text className="text-3xl font-semibold text-ink">
            {stock.data?.currentGrams != null ? (stock.data.currentGrams / 1000).toFixed(2) : "0.00"}
          </Text>
          <Text className="pb-1 text-sm text-muted">kg remaining</Text>
        </View>
        <Button
          label="Log a purchase"
          onPress={() => router.push(`/purchase/new?petId=${activePet.id}`)}
        />
      </Card>

      {calc && (
        <Card className="gap-3">
          <Text className="text-sm font-semibold text-ink">Composition (per day)</Text>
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

      <Card className="gap-2">
        <Text className="text-sm font-semibold text-ink">Health (last 7 days)</Text>
        {bristolAvg.data != null ? (
          <Text className="text-sm text-ink">
            Bristol average: <Text className="font-semibold">{bristolAvg.data.toFixed(1)}</Text>
          </Text>
        ) : (
          <Text className="text-sm text-muted">No entries yet — log one when you can.</Text>
        )}
        <Button
          label="Add log entry"
          variant="secondary"
          onPress={() => router.push("/log/new")}
        />
      </Card>
    </ScrollView>
  );
}

function PetSwitcher({
  pets,
  activeId,
}: {
  pets: { id: number; name: string; species: "dog" | "cat" }[];
  activeId: number | null;
}) {
  const qc = useQueryClient();
  if (pets.length <= 1) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {pets.map((p) => {
        const active = p.id === activeId;
        return (
          <Pressable
            key={p.id}
            onPress={async () => {
              const { updateSettings } = await import("../../lib/db/queries/settings");
              await updateSettings({ activePetId: p.id });
              void qc.invalidateQueries();
            }}
            className={`rounded-full px-4 py-2 border ${active ? "bg-brand border-brand" : "bg-card border-border"}`}
          >
            <Text className={`text-sm font-medium ${active ? "text-brand-fg" : "text-ink"}`}>
              {p.species === "dog" ? "🐶" : "🐱"} {p.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
