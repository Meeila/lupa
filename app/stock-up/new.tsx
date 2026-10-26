import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { startOfDay } from "date-fns";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  createStockUp,
  getStockUp,
  setStockUpStartedAt,
  updateStockUpTargets,
} from "../../lib/db/queries/stockUp";
import {
  ageMonths,
  calculateBarf,
  compositionFor,
  parseCompositionOverride,
} from "../../lib/domain/barf";
import { recomputeStockUpStatus } from "../../lib/domain/recomputeStockUpStatus";
import {
  applyCarryover,
  describeCarryover,
  isSignificant,
  ZERO_CARRYOVER,
} from "../../lib/domain/carryover";
import { clearCarryover, getCarryover } from "../../lib/db/queries/carryover";
import { computeTargets, ROW_COLOR, ROW_ORDER } from "../../lib/domain/stockUp";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePet } from "../../lib/hooks/usePets";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import {
  selectDay,
  selectionEnd,
  setDayCount,
  type DaySelection,
} from "../../lib/domain/daySelection";
import colors from "../../lib/ui/colors";
import { useTranslation } from "react-i18next";
import { rowLabels } from "../../lib/i18n/labels";
import { formatDate } from "../../lib/i18n/dates";
import { formatKg } from "../../lib/i18n/numbers";
import {
  markOutline,
  markRange,
  PlanCalendar,
  toISODate,
  type Marked,
} from "../../lib/ui/PlanCalendar";

const MIN_DAYS = 1;
const MAX_DAYS = 90;
const DEFAULT_DAYS = 7;

function StepperButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label === "+" ? t("stockUp.addDay") : t("stockUp.removeDay")}
      activeOpacity={0.7}
      onPress={onPress}
      disabled={disabled}
      style={{
        width: 44,
        height: 44,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.card,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text style={{ fontSize: 20, fontWeight: "600", color: colors.brand }}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function NewStockUp() {
  const { t } = useTranslation();
  const rows = rowLabels(t);
  const params = useLocalSearchParams<{ petId?: string; planId?: string }>();
  const petIdParam = params.petId;
  const editingId = params.planId ? Number(params.planId) : null;
  const activeId = useActivePetId();
  const qc = useQueryClient();

  // Editing an existing plan reuses this whole screen; only the save step differs.
  const existing = useQuery({
    queryKey: ["stock-up", editingId],
    queryFn: () => getStockUp(editingId!),
    enabled: editingId != null,
  });

  const petId = existing.data?.petId ?? (petIdParam ? Number(petIdParam) : activeId.data ?? null);
  const pet = usePet(petId);

  // A previous plan may have ended imbalanced and been carried forward.
  const pendingCarryover = useQuery({
    queryKey: ["carryover", petId],
    queryFn: () => getCarryover(petId!),
    enabled: petId != null,
  });

  const today = useMemo(() => startOfDay(new Date()), []);
  const [selection, setSelection] = useState<DaySelection>({
    start: today,
    days: DEFAULT_DAYS,
    awaitingEnd: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [seeded, setSeeded] = useState(false);

  // Seed the calendar from the plan being edited, once its row arrives.
  useEffect(() => {
    if (seeded || editingId == null || !existing.data) return;
    setSelection({
      start: existing.data.startedAt ? startOfDay(existing.data.startedAt) : today,
      days: existing.data.targetDays,
      awaitingEnd: false,
    });
    setSeeded(true);
  }, [seeded, editingId, existing.data, today]);

  const { start, days, awaitingEnd } = selection;
  const end = selectionEnd(selection);

  const markedDates = useMemo(() => {
    const marked: Marked = {};
    if (end) markRange(start, end, colors.brand, marked);
    markOutline(marked, today, colors.warn);
    return marked;
  }, [start, end, today]);

  const pickDay = (picked: Date) => setSelection((s) => selectDay(s, picked, MAX_DAYS));
  const setDays = (n: number) => setSelection((s) => setDayCount(s, n, MAX_DAYS));
  const clear = () => setSelection({ start: today, days: 0, awaitingEnd: false });

  const preview = useMemo(() => {
    if (!pet.data || days < MIN_DAYS) return null;
    const calc = calculateBarf({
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
    const months = ageMonths(pet.data.birthdate);
    const isPuppy = months < 12;
    const ratios =
      parseCompositionOverride(pet.data.profile.compositionOverride) ??
      compositionFor(
        pet.data.species,
        pet.data.profile.feedsBones,
        pet.data.profile.hasVeggies,
        isPuppy,
      );
    const base = computeTargets(calc.dailyGrams, days, ratios);
    const carry = pendingCarryover.data ?? ZERO_CARRYOVER;
    const targets = applyCarryover(base, carry);
    const totalG = Object.values(targets).reduce((s, v) => s + v, 0);
    return { dailyGrams: calc.dailyGrams, targets, totalG, carry };
  }, [pet.data, days, pendingCarryover.data]);

  const submit = async () => {
    if (!petId || !pet.data) {
      Alert.alert(t("purchase.noActivePet"));
      return;
    }
    if (!preview) return;
    setSubmitting(true);
    try {
      if (editingId != null && existing.data) {
        await updateStockUpTargets(editingId, days, preview.targets);
        await setStockUpStartedAt(editingId, start);
        await recomputeStockUpStatus({ ...existing.data, targetDays: days });
        void qc.invalidateQueries();
        router.back();
        return;
      }
      const id = await createStockUp({
        petId,
        targetDays: days,
        dailyGramsSnapshot: preview.dailyGrams,
        targets: preview.targets,
      });
      await setStockUpStartedAt(id, start);
      // The new plan has absorbed the correction; it must not apply again.
      if (isSignificant(preview.carry)) await clearCarryover(petId);
      void qc.invalidateQueries();
      router.replace(`/stock-up/${id}` as any);
    } catch (e: any) {
      Alert.alert(
        editingId != null ? t("stockUp.saveFailed") : t("stockUp.createFailed"),
        e?.message ?? t("common.tryAgain"),
      );
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen
        options={{ title: editingId != null ? t("stockUp.titleEdit") : t("stockUp.titleNew") }}
      />
      <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card className="gap-3">
          <Text className="text-base font-semibold text-ink">
            {editingId != null ? t("stockUp.titleEdit") : t("stockUp.titleNew")}
          </Text>
          <Text className="text-xs text-muted">
            {awaitingEnd ? t("stockUp.tapLastDay") : t("stockUp.tapToStart")}
          </Text>

          <PlanCalendar
            initialDate={toISODate(today)}
            minDate={toISODate(today)}
            markedDates={markedDates}
            onDayPress={(d) => pickDay(new Date(d.year, d.month - 1, d.day))}
          />

          <Text className="text-sm font-semibold text-ink">
            {t("stockUp.numberOfDays", { min: MIN_DAYS, max: MAX_DAYS })}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <StepperButton label="−" onPress={() => setDays(days - 1)} disabled={days <= 0} />
            <TextInput
              accessibilityLabel={t("stockUp.numberOfDaysA11y")}
              value={days === 0 ? "" : String(days)}
              onChangeText={(v) => {
                const n = parseInt(v.replace(/[^0-9]/g, ""), 10);
                setDays(Number.isFinite(n) ? n : 0);
              }}
              keyboardType="number-pad"
              inputMode="numeric"
              selectTextOnFocus
              style={{
                minWidth: 64,
                height: 44,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.border,
                textAlign: "center",
                fontSize: 17,
                fontWeight: "700",
                color: colors.ink,
                backgroundColor: colors.card,
                paddingVertical: 0,
              }}
            />
            <StepperButton
              label="+"
              onPress={() => setDays(days + 1)}
              disabled={days >= MAX_DAYS}
            />
            <TouchableOpacity activeOpacity={0.7} onPress={clear} hitSlop={8}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: colors.brand }}>
                {t("wizard2.clear")}
              </Text>
            </TouchableOpacity>
          </View>

          {end && (
            <Text className="text-xs text-muted">
              {formatDate(start, "weekdayDayMonth")} → {formatDate(end, "weekdayDayMonth")}
            </Text>
          )}
        </Card>

        {preview && (
          <Card className="gap-3">
            <View className="flex-row items-end gap-2">
              <Text className="text-3xl font-bold text-ink">
                {formatKg(preview.totalG)}
              </Text>
              <Text className="pb-1 text-sm text-muted">{t("stockUp.kgTotalTarget")}</Text>
            </View>
            <Text className="text-xs text-muted">
              {t("stockUp.perDay", { grams: preview.dailyGrams, days })}
            </Text>
            {isSignificant(preview.carry) && (
              <Text style={{ fontSize: 12, color: colors.warn }}>
                {t("stockUp.balancedForLastPlan", {
                  summary: describeCarryover(preview.carry, rows),
                })}
              </Text>
            )}
            <View className="gap-2 mt-1">
              {ROW_ORDER.map((k) => {
                const v = preview.targets[k];
                if (v <= 0) return null;
                return (
                  <View key={k} className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2">
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ROW_COLOR[k] }} />
                      <Text className="text-sm text-ink">{rows[k]}</Text>
                    </View>
                    <Text className="text-sm font-medium text-ink">{v} g</Text>
                  </View>
                );
              })}
            </View>
          </Card>
        )}

        <Button
          label={editingId != null ? t("purchase.saveEdit") : t("stockUp.createPlan")}
          onPress={submit}
          loading={submitting}
          disabled={!preview}
        />
        <Button label={t("common.cancel")} variant="ghost" onPress={() => router.back()} disabled={submitting} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
