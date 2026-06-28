import { router } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { Calendar } from "react-native-calendars";
import { format } from "date-fns";

import { calculateBarf, COMPONENT_LABEL, parseCompositionOverride, type Component } from "../../lib/domain/barf";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePet, usePets } from "../../lib/hooks/usePets";
import { useStock } from "../../lib/hooks/useStock";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { PhotoAvatar } from "../../lib/ui/PhotoAvatar";
import { Pill } from "../../lib/ui/Pill";

export default function Today() {
  const qc = useQueryClient();
  const pets = usePets();
  const activeId = useActivePetId();
  const pet = usePet(activeId.data ?? null);
  const stock = useStock(activeId.data ?? null);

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
      percentOverride: pet.data.profile.percentOverride,
      compositionOverride: parseCompositionOverride(pet.data.profile.compositionOverride),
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
        <View className="flex-row items-center gap-2 flex-wrap">
          {calc && (
            <Pill
              label={`${(calc.percent * 100).toFixed(1)}% of bodyweight`}
              tone="brand"
            />
          )}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push(`/portion/${activePet.id}` as any)}
            className="rounded-full border border-border bg-card px-3 py-1"
          >
            <Text className="text-xs font-semibold text-brand">Edit</Text>
          </TouchableOpacity>
          {calc?.isPuppy && <Pill label="Puppy band" tone="warn" />}
          {activePet.profile.dailyGramsOverride && (
            <Pill label="Manual override" tone="neutral" />
          )}
        </View>
      </Card>

      <ScheduleCard
        currentGrams={stock.data?.currentGrams ?? 0}
        daysLeft={stock.data?.daysLeft ?? null}
        runoutDate={stock.data?.runoutDate ?? null}
        onLogPurchase={() => router.push(`/purchase/new?petId=${activePet.id}`)}
      />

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

    </ScrollView>
  );
}

function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function ScheduleCard({
  currentGrams,
  daysLeft,
  runoutDate,
  onLogPurchase,
}: {
  currentGrams: number;
  daysLeft: number | null;
  runoutDate: Date | null;
  onLogPurchase: () => void;
}) {
  const today = new Date();
  const todayISO = toISODate(today);
  const runoutISO = runoutDate ? toISODate(runoutDate) : null;

  const tone =
    daysLeft == null
      ? "neutral"
      : daysLeft <= 3
        ? "bad"
        : daysLeft <= 7
          ? "warn"
          : "good";
  const dayNumberColor =
    tone === "bad" ? "#dc2626" : tone === "warn" ? "#d97706" : tone === "good" ? "#16a34a" : "#171717";

  const markedDates: Record<string, any> = {
    [todayISO]: {
      selected: true,
      selectedColor: "#7c3aed",
      selectedTextColor: "#ffffff",
    },
  };
  if (runoutISO && runoutISO !== todayISO) {
    markedDates[runoutISO] = {
      selected: true,
      selectedColor: "#dc2626",
      selectedTextColor: "#ffffff",
    };
  }

  return (
    <Card className="gap-3">
      <View className="flex-row items-end gap-2">
        <Text style={{ fontSize: 64, fontWeight: "800", color: dayNumberColor, lineHeight: 64 }}>
          {daysLeft != null ? daysLeft : "—"}
        </Text>
        <Text className="pb-3 text-base text-muted">
          {daysLeft === 1 ? "day left" : "days left"}
        </Text>
      </View>
      <Text className="text-xs text-muted">
        {currentGrams > 0
          ? `${(currentGrams / 1000).toFixed(2)} kg remaining`
          : "No stock — log a purchase to track."}
        {runoutDate ? ` · runs out ${format(runoutDate, "EEE, MMM d")}` : null}
      </Text>

      <View className="mt-1 overflow-hidden rounded-2xl border border-border">
        <Calendar
          current={todayISO}
          enableSwipeMonths
          hideExtraDays
          markedDates={markedDates}
          theme={{
            backgroundColor: "#ffffff",
            calendarBackground: "#ffffff",
            todayTextColor: "#7c3aed",
            arrowColor: "#7c3aed",
            textSectionTitleColor: "#737373",
            monthTextColor: "#171717",
            textMonthFontWeight: "600",
            textDayFontSize: 14,
            textMonthFontSize: 14,
            textDayHeaderFontSize: 11,
          }}
        />
      </View>

      <View className="flex-row items-center gap-3 mt-1">
        <View className="flex-row items-center gap-1.5">
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#7c3aed" }} />
          <Text className="text-xs text-muted">Today</Text>
        </View>
        {runoutDate && (
          <View className="flex-row items-center gap-1.5">
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#dc2626" }} />
            <Text className="text-xs text-muted">Runs out</Text>
          </View>
        )}
      </View>

      <Button label="Log a purchase" onPress={onLogPurchase} />
    </Card>
  );
}

function PetSwitcher({
  pets,
  activeId,
}: {
  pets: { id: number; name: string; species: "dog" | "cat"; photoUri: string | null }[];
  activeId: number | null;
}) {
  const qc = useQueryClient();
  if (pets.length <= 1) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {pets.map((p) => {
        const active = p.id === activeId;
        return (
          <TouchableOpacity
            key={p.id}
            activeOpacity={0.8}
            onPress={async () => {
              const { updateSettings } = await import("../../lib/db/queries/settings");
              await updateSettings({ activePetId: p.id });
              void qc.invalidateQueries();
            }}
            className={`flex-row items-center gap-2 rounded-full pl-1.5 pr-4 py-1 border ${active ? "bg-brand border-brand" : "bg-card border-border"}`}
          >
            <PhotoAvatar uri={p.photoUri} species={p.species} size="sm" />
            <Text className={`text-sm font-medium ${active ? "text-brand-fg" : "text-ink"}`}>
              {p.name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}
