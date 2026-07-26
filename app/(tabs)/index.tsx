import { FontAwesome6, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar } from "react-native-calendars";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { calculateBarf, parseCompositionOverride } from "../../lib/domain/barf";
import { activePlan, planSchedule, planWindow } from "../../lib/domain/stockUp";
import { listStockUps } from "../../lib/db/queries/stockUp";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePet, usePets } from "../../lib/hooks/usePets";
import { useStock } from "../../lib/hooks/useStock";
import { Button } from "../../lib/ui/Button";
import { PhotoAvatar } from "../../lib/ui/PhotoAvatar";
import colors from "../../lib/ui/colors";

const INK = colors.ink;
const MUTED = colors.muted;
const ACCENT = colors.brand;
const TODAY_OUTLINE = colors.warn;

/** Green when comfortable, amber at 2-3 days, red-orange at ≤1 (per design states). */
function stateColor(daysLeft: number | null): string {
  if (daysLeft == null) return MUTED;
  if (daysLeft <= 1) return colors.brand;
  if (daysLeft <= 3) return colors.warn;
  return colors.good;
}

export default function Today() {
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const pets = usePets();
  const activeId = useActivePetId();
  const pet = usePet(activeId.data ?? null);
  const stock = useStock(activeId.data ?? null);

  const currentPlan = useQuery({
    queryKey: ["active-plan", activeId.data],
    queryFn: async () => {
      if (!activeId.data) return null;
      return activePlan(await listStockUps(activeId.data));
    },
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
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingHorizontal: 20,
        paddingBottom: 120,
        gap: 20,
      }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refetchAll} />}
    >
      <PetSwitcher pets={pets.data ?? []} activeId={activeId.data ?? null} />

      <ScheduleCard
        daysLeft={stock.data?.daysLeft ?? null}
        startedAt={currentPlan.data?.startedAt ?? null}
        targetDays={currentPlan.data?.targetDays ?? null}
      />

      <Button
        label="Plan a stock up"
        onPress={() => router.push(`/stock-up/new?petId=${activePet.id}`)}
      />

      <View style={{ flexDirection: "row", gap: 8 }}>
        <PhotoAvatar uri={activePet.photoUri} species={activePet.species} size={90} shape="square" />
        <View style={{ flex: 1, gap: 8 }}>
          <Text style={{ fontSize: 18, fontWeight: "600", color: INK }}>{activePet.name}</Text>
          {calc && (
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 14, color: MUTED }}>
                Daily portion: {calc.dailyGrams}g
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
                <NutrientStat grams={calc.breakdown.muscle + calc.breakdown.bone} label="meat and bone">
                  <FontAwesome6 name="drumstick-bite" size={15} color={INK} />
                </NutrientStat>
                <NutrientStat grams={calc.breakdown.liver} label="liver">
                  <LiverIcon />
                </NutrientStat>
                <NutrientStat grams={calc.breakdown.organs} label="giblets">
                  <MaterialCommunityIcons name="stomach" size={16} color={INK} />
                </NutrientStat>
                <NutrientStat grams={calc.breakdown.fruits + calc.breakdown.veg} label="fruits and vegetables">
                  <FontAwesome6 name="carrot" size={15} color={INK} />
                </NutrientStat>
              </View>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

function NutrientStat({
  grams,
  label,
  children,
}: {
  grams: number;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View
      accessibilityLabel={`${grams} grams ${label}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
    >
      <View style={{ width: 16, height: 16, alignItems: "center", justifyContent: "center" }}>
        {children}
      </View>
      <Text style={{ fontSize: 14, color: MUTED }}>{grams}g</Text>
    </View>
  );
}

// Liver glyph exported from the Figma design (no Font Awesome equivalent).
const LIVER_SVG = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M0.669315 10.5167C0.745809 10.9304 0.382466 12.7574 0.191233 13.6192C0.956165 15.1085 2.16731 14.3776 2.67726 13.8261C3.0916 12.7229 4.32187 10.6201 5.92822 11.0338C7.53458 11.4475 8.25489 10.7235 8.41425 10.3098C8.41425 8.48968 8.478 4.38052 8.50987 2.55346C7.68119 2.31215 5.52663 1.76748 3.53781 1.51928C1.05178 1.20902 0 4.72525 0 6.17311C0 7.62097 0.573699 9.9996 0.669315 10.5167Z" fill="${INK}"/><path d="M9.37042 9.99959V2.7603C16.6373 2.86372 16.2548 4.62183 15.7767 5.03551C15.2986 5.44918 13.0038 7.51755 12.4301 8.65515C11.9712 9.56524 10.1991 9.93065 9.37042 9.99959Z" fill="${INK}"/></svg>`;

function LiverIcon() {
  return (
    <Image
      source={{ uri: `data:image/svg+xml;utf8,${encodeURIComponent(LIVER_SVG)}` }}
      style={{ width: 16, height: 16 }}
      contentFit="contain"
    />
  );
}

function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function ScheduleCard({
  daysLeft: stockDaysLeft,
  startedAt,
  targetDays,
}: {
  daysLeft: number | null;
  startedAt: Date | null;
  targetDays: number | null;
}) {
  const today = new Date();
  const todayISO = toISODate(today);

  // A plan with a start day drives the countdown; otherwise fall back to plain
  // stock tracking, which covers the days between tomorrow and the runout date.
  const hasPlan = startedAt != null && targetDays != null;
  const schedule = hasPlan ? planSchedule(startedAt, targetDays, today) : null;
  const window = hasPlan
    ? planWindow(startedAt, targetDays, today)
    : stockDaysLeft != null && stockDaysLeft > 0
      ? { from: addDays(today, 1), to: addDays(today, stockDaysLeft) }
      : null;

  const daysLeft = schedule ? schedule.daysLeft : stockDaysLeft;
  const color = stateColor(daysLeft);

  const markedDates: Record<string, any> = {};
  if (window) {
    const span = Math.min(differenceInCalendarDays(window.to, window.from), 365);
    for (let i = 0; i <= span; i++) {
      markedDates[toISODate(addDays(window.from, i))] = {
        customStyles: {
          container: { backgroundColor: color, borderRadius: 10 },
          text: { color: "#ffffff" },
        },
      };
    }
  }
  // Today keeps its outline even when it falls inside the covered stretch.
  markedDates[todayISO] = {
    customStyles: {
      container: {
        ...(markedDates[todayISO]?.customStyles?.container ?? {}),
        borderWidth: 1,
        borderColor: TODAY_OUTLINE,
        borderRadius: 10,
      },
      text: markedDates[todayISO]?.customStyles?.text ?? { color: INK },
    },
  };

  return (
    <View style={{ gap: 0 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 4 }}>
        <Text style={{ fontSize: 72, fontWeight: "800", color, lineHeight: 76 }}>
          {daysLeft != null ? daysLeft : "—"}
        </Text>
        <Text style={{ fontSize: 16, color: MUTED, paddingBottom: 12 }}>
          {daysLeft === 1 ? "day left" : "days left"}
        </Text>
      </View>
      {schedule?.status === "scheduled" && startedAt != null && (
        // Without this the count reads as if feeding had already begun.
        <Text style={{ fontSize: 14, color: MUTED, marginBottom: 12 }}>
          Starts {format(startedAt, "EEE, MMM d")} · in {schedule.daysUntilStart}{" "}
          {schedule.daysUntilStart === 1 ? "day" : "days"}
        </Text>
      )}

      <View
        style={{
          borderRadius: 10,
          overflow: "hidden",
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: "#ffffff",
        }}
      >
        <Calendar
          current={todayISO}
          enableSwipeMonths
          markingType="custom"
          markedDates={markedDates}
          renderHeader={(date: any) => (
            <View style={{ flex: 1, alignItems: "flex-start" }}>
              <Text style={{ fontSize: 17, fontWeight: "600", color: INK }}>
                {format(new Date(date), "MMMM yyyy")}
              </Text>
            </View>
          )}
          theme={{
            backgroundColor: "transparent",
            calendarBackground: "transparent",
            todayTextColor: INK,
            dayTextColor: INK,
            textDisabledColor: "#e0c39f",
            arrowColor: ACCENT,
            textSectionTitleColor: MUTED,
            monthTextColor: INK,
            textMonthFontWeight: "600",
            textDayFontSize: 18,
            textMonthFontSize: 17,
            textDayHeaderFontSize: 13,
            textDayHeaderFontWeight: "600",
          }}
        />
      </View>
    </View>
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
