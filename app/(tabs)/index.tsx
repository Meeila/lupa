import { FontAwesome6, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays } from "date-fns";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { formatDate } from "../../lib/i18n/dates";

import { calculateBarf, parseCompositionOverride } from "../../lib/domain/barf";
import { feedingDays, type PausedDays } from "../../lib/domain/pauses";
import {
  activePlan,
  planDays,
  planSchedule,
  daysOfFoodLeft,
  stockedDays,
} from "../../lib/domain/stockUp";
import { listPausedDays, pauseDays, resumeDays } from "../../lib/db/queries/pauses";
import { listStockUps, purchaseTotalsForStockUp } from "../../lib/db/queries/stockUp";
import type { StockUpTotals } from "../../lib/domain/stockUp";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePausedDays } from "../../lib/hooks/usePausedDays";
import { usePet, usePets } from "../../lib/hooks/usePets";
import { useStock } from "../../lib/hooks/useStock";
import { Button } from "../../lib/ui/Button";
import { PauseSheet } from "../../lib/ui/PauseSheet";
import { PhotoAvatar } from "../../lib/ui/PhotoAvatar";
import {
  markOutline,
  markPaused,
  markPlannedDays,
  markStockedDays,
  PlanCalendar,
  toISODate,
  type Marked,
} from "../../lib/ui/PlanCalendar";
import colors from "../../lib/ui/colors";

const INK = colors.ink;
const MUTED = colors.muted;
const TODAY_OUTLINE = colors.warn;

export default function Today() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const pets = usePets();
  const activeId = useActivePetId();
  const pet = usePet(activeId.data ?? null);
  const stock = useStock(activeId.data ?? null);
  const paused = usePausedDays(activeId.data ?? null);
  /** The calendar day whose pause sheet is open, as "2026-11-21". */
  const [sheetDay, setSheetDay] = useState<string | null>(null);

  const currentPlan = useQuery({
    queryKey: ["active-plan", activeId.data],
    queryFn: async () => {
      if (!activeId.data) return null;
      // A plan on hold runs past its original last day, so the pauses decide
      // whether it is still the one being fed.
      return activePlan(
        await listStockUps(activeId.data),
        new Date(),
        await listPausedDays(activeId.data),
      );
    },
    enabled: activeId.data != null,
  });

  const planTotals = useQuery({
    queryKey: ["stock-up-totals", currentPlan.data?.id],
    queryFn: () => purchaseTotalsForStockUp(currentPlan.data!.id),
    enabled: currentPlan.data != null,
  });

  // A plan whose targets are not yet covered by purchases still needs shopping.
  const planNeedsShopping = useMemo(() => {
    const plan = currentPlan.data;
    if (!plan) return false;
    const target =
      plan.targetMuscleG +
      plan.targetBoneG +
      plan.targetOrgansG +
      plan.targetLiverG +
      plan.targetVegG +
      plan.targetFruitsG;
    const bought = planTotals.data ? sumTotals(planTotals.data) : 0;
    return target > 0 && bought < target;
  }, [currentPlan.data, planTotals.data]);

  const calc = useMemo(() => {
    if (!pet.data) return null;
    return calculateBarf({
      species: pet.data.species,
      weightG: pet.data.weightG,
      birthdate: pet.data.birthdate,
      activityLevel: pet.data.activityLevel,
      weightGoal: pet.data.weightGoal,
      targetWeightG: pet.data.targetWeightG,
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

  // Days back to the start of the plan can be paused after the fact — a
  // weekend away that nobody logged — but not days before any plan existed.
  const todayKey = toISODate(new Date());
  const planStartKey = currentPlan.data?.startedAt ? toISODate(currentPlan.data.startedAt) : null;
  const earliestKey = planStartKey != null && planStartKey < todayKey ? planStartKey : todayKey;
  const openDay = (key: string) => {
    if (key >= earliestKey || paused.has(key)) setSheetDay(key);
  };
  // Everything that counts days reads the pauses, so everything is refetched:
  // the plan, the stock, and through it the low-stock reminder's date.
  const changePauses = async (work: Promise<void>) => {
    await work;
    await qc.invalidateQueries();
  };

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
        petName={activePet.name}
        daysLeft={stock.data?.daysLeft ?? null}
        startedAt={currentPlan.data?.startedAt ?? null}
        targetDays={currentPlan.data?.targetDays ?? null}
        dailyGramsSnapshot={currentPlan.data?.dailyGramsSnapshot ?? null}
        purchasedG={planTotals.data ? sumTotals(planTotals.data) : 0}
        paused={paused}
        onDayPress={openDay}
      />

      {/* An unfinished plan needs shopping, not another plan. The purchase has
          to carry the plan's id, or it counts towards nothing and the plan sits
          at zero while the user is sure they logged it. */}
      {planNeedsShopping && currentPlan.data ? (
        <Button
          label={t("today2.addPurchase")}
          onPress={() =>
            router.push(
              `/purchase/add?petId=${activePet.id}&stockUpId=${currentPlan.data!.id}` as any,
            )
          }
        />
      ) : (
        <Button
          label={t("today.planStockUp")}
          onPress={() => router.push(`/stock-up/new?petId=${activePet.id}`)}
        />
      )}

      <View style={{ flexDirection: "row", gap: 8 }}>
        <PhotoAvatar uri={activePet.photoUri} species={activePet.species} size={90} shape="square" />
        <View style={{ flex: 1, gap: 8 }}>
          <Text style={{ fontSize: 18, fontWeight: "600", color: INK }}>{activePet.name}</Text>
          {calc && (
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 14, color: MUTED }}>
                {t("today.dailyPortion", { grams: calc.dailyGrams })}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
                <NutrientStat grams={calc.breakdown.muscle + calc.breakdown.bone} label={t("today.meatAndBone")}>
                  <FontAwesome6 name="drumstick-bite" size={15} color={INK} />
                </NutrientStat>
                <NutrientStat grams={calc.breakdown.liver} label={t("today.liver")}>
                  <LiverIcon />
                </NutrientStat>
                <NutrientStat grams={calc.breakdown.organs} label={t("today.giblets")}>
                  <MaterialCommunityIcons name="stomach" size={16} color={INK} />
                </NutrientStat>
                <NutrientStat grams={calc.breakdown.fruits + calc.breakdown.veg} label={t("today.fruitsAndVegetables")}>
                  <FontAwesome6 name="carrot" size={15} color={INK} />
                </NutrientStat>
              </View>
            </View>
          )}
        </View>
      </View>

      <PauseSheet
        day={sheetDay}
        petName={activePet.name}
        paused={paused}
        onPause={(days) => changePauses(pauseDays(activePet.id, days))}
        onResume={(days) => changePauses(resumeDays(activePet.id, days))}
        onClose={() => setSheetDay(null)}
      />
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
  const { t } = useTranslation();
  return (
    <View
      accessibilityLabel={t("today.nutrientA11y", { grams, label })}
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

function sumTotals(t: StockUpTotals): number {
  return t.muscleG + t.boneG + t.organsG + t.liverG + t.vegG + t.fruitsG;
}

function ScheduleCard({
  petName,
  daysLeft: stockDaysLeft,
  startedAt,
  targetDays,
  dailyGramsSnapshot,
  purchasedG,
  paused,
  onDayPress,
}: {
  petName: string;
  daysLeft: number | null;
  startedAt: Date | null;
  targetDays: number | null;
  dailyGramsSnapshot: number | null;
  purchasedG: number;
  paused: PausedDays;
  onDayPress: (day: string) => void;
}) {
  const { t } = useTranslation();
  const today = new Date();
  const todayISO = toISODate(today);

  // A plan with a start day drives the countdown; otherwise fall back to plain
  // stock tracking, which covers the days between tomorrow and the runout date.
  const hasPlan = startedAt != null && targetDays != null;
  const schedule = hasPlan ? planSchedule(startedAt, targetDays, today, paused) : null;
  // Only the days actually bought get filled, so the calendar never promises
  // meals that haven't been purchased. Days on hold are stepped over: the
  // portion that was due moves to the next day that is not.
  const stocked = hasPlan
    ? dailyGramsSnapshot != null
      ? stockedDays(startedAt, targetDays, dailyGramsSnapshot, purchasedG, today, paused)
      : []
    : stockDaysLeft != null && stockDaysLeft > 0
      ? feedingDays(addDays(today, 1), stockDaysLeft, paused)
      : [];

  // With a plan, days left means days of food bought for it — not how much of
  // the plan's window is still ahead. A plan with an empty fridge is zero days.
  const daysLeft = daysOfFoodLeft(
    hasPlan && dailyGramsSnapshot != null ? { startedAt, targetDays, dailyGramsSnapshot } : null,
    purchasedG,
    stockDaysLeft,
    today,
    paused,
  );
  // One day left still means there is something in the bowl today.
  const fedToday = (daysLeft ?? 0) > 0;
  // On hold today: neither "has food" nor "has none" is the point.
  const pausedToday = paused.has(todayISO);

  const markedDates: Marked = {};
  // Outline the plan first so the days it covers are visible even with nothing
  // bought, then fill the stretch the purchases actually pay for.
  if (hasPlan) markPlannedDays(planDays(startedAt, targetDays, today, paused), markedDates);
  markStockedDays(stocked, markedDates);
  markPaused(paused, markedDates);
  // Today keeps its outline even when it falls inside the covered stretch.
  markOutline(markedDates, today, TODAY_OUTLINE);

  return (
    <View style={{ gap: 0 }}>
      {/* The question on opening the app is "is there food today?", so that is
          the sentence; the count is the detail underneath it. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pausedToday ? colors.muted : fedToday ? colors.good : colors.brand,
          }}
        >
          <FontAwesome6
            name={pausedToday ? "pause" : fedToday ? "check" : "exclamation"}
            size={pausedToday ? 11 : 13}
            color="#ffffff"
          />
        </View>
        <Text
          style={{
            flex: 1,
            fontSize: 20,
            fontWeight: "700",
            color: pausedToday ? colors.muted : fedToday ? colors.good : colors.brand,
          }}
        >
          {pausedToday
            ? t("today.pausedToday")
            : fedToday
              ? t("today.hasFood", { name: petName })
              : t("today.noFood", { name: petName })}
        </Text>
      </View>
      <Text style={{ fontSize: 15, color: MUTED, marginTop: 4 }}>
        {t("today.daysOfStock", { count: daysLeft ?? 0 })}
      </Text>
      {schedule?.status === "scheduled" && startedAt != null && (
        // Without this the count reads as if feeding had already begun.
        <Text style={{ fontSize: 14, color: MUTED, marginBottom: 12 }}>
          {t("today.startsOn", { date: formatDate(startedAt, "weekdayDayMonth") })} ·{" "}
          {t("today.inDays", { count: schedule.daysUntilStart })}
        </Text>
      )}

      <PlanCalendar
        initialDate={todayISO}
        markedDates={markedDates}
        onDayPress={(day) => onDayPress(day.dateString)}
      />
      {/* Nothing about a calendar says its days can be tapped, so this does. */}
      <Text style={{ fontSize: 13, color: MUTED, marginTop: 8 }}>{t("today.pauseHint")}</Text>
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
