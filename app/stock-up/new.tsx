import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { format, startOfDay } from "date-fns";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";

import { insertPurchase } from "../../lib/db/queries/purchases";
import { createStockUp, getStockUp, setStockUpStartedAt } from "../../lib/db/queries/stockUp";
import {
  ageMonths,
  calculateBarf,
  compositionFor,
  parseCompositionOverride,
} from "../../lib/domain/barf";
import { recomputeStockUpStatus } from "../../lib/domain/recomputeStockUpStatus";
import { computeTargets, ROW_COLOR, ROW_LABEL, ROW_ORDER } from "../../lib/domain/stockUp";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePet } from "../../lib/hooks/usePets";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { DateField } from "../../lib/ui/DateField";
import { Field, Input } from "../../lib/ui/Field";

export default function NewStockUp() {
  const params = useLocalSearchParams<{
    petId?: string;
    leftoverMuscleG?: string;
    leftoverBoneG?: string;
    leftoverOrgansG?: string;
    leftoverLiverG?: string;
    leftoverVegG?: string;
    leftoverFruitsG?: string;
  }>();
  const petIdParam = params.petId;
  const activeId = useActivePetId();
  const qc = useQueryClient();

  const carryover = useMemo(() => {
    const parse = (s: string | undefined) => {
      if (!s) return 0;
      const n = parseInt(s, 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    return {
      muscleG: parse(params.leftoverMuscleG),
      boneG: parse(params.leftoverBoneG),
      organsG: parse(params.leftoverOrgansG),
      liverG: parse(params.leftoverLiverG),
      vegG: parse(params.leftoverVegG),
      fruitsG: parse(params.leftoverFruitsG),
    };
  }, [
    params.leftoverMuscleG,
    params.leftoverBoneG,
    params.leftoverOrgansG,
    params.leftoverLiverG,
    params.leftoverVegG,
    params.leftoverFruitsG,
  ]);
  const carryoverTotalG =
    carryover.muscleG +
    carryover.boneG +
    carryover.organsG +
    carryover.liverG +
    carryover.vegG +
    carryover.fruitsG;
  const hasCarryover = carryoverTotalG > 0;

  const petId = petIdParam ? Number(petIdParam) : activeId.data ?? null;
  const pet = usePet(petId);

  const [text, setText] = useState("7");
  const [startDate, setStartDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const days = useMemo(() => {
    const n = parseInt(text, 10);
    return Number.isFinite(n) && n > 0 && n <= 60 ? n : null;
  }, [text]);

  const preview = useMemo(() => {
    if (!pet.data || days == null) return null;
    const calc = calculateBarf({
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
    const targets = computeTargets(calc.dailyGrams, days, ratios);
    const totalG = Object.values(targets).reduce((s, v) => s + v, 0);
    return { dailyGrams: calc.dailyGrams, targets, totalG };
  }, [pet.data, days]);

  const submit = async () => {
    if (!petId || !pet.data) {
      Alert.alert("No active pet");
      return;
    }
    if (days == null) {
      setError("Enter 1–60 days");
      return;
    }
    if (!preview) return;
    setSubmitting(true);
    try {
      const id = await createStockUp({
        petId,
        targetDays: days,
        dailyGramsSnapshot: preview.dailyGrams,
        targets: preview.targets,
      });
      if (hasCarryover) {
        await insertPurchase({
          petId,
          purchasedAt: new Date(),
          grams: carryoverTotalG,
          animalPartId: null,
          meatG: carryover.muscleG || null,
          boneG: carryover.boneG || null,
          organsG: carryover.organsG || null,
          liverG: carryover.liverG || null,
          vegG: carryover.vegG || null,
          fruitsG: carryover.fruitsG || null,
          stockUpId: id,
        });
        const plan = await getStockUp(id);
        if (plan) await recomputeStockUpStatus(plan);
      }
      const [y, m, d] = startDate.split("-").map((s) => parseInt(s, 10));
      if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
        await setStockUpStartedAt(id, new Date(y, m - 1, d));
      }
      void qc.invalidateQueries();
      router.replace(`/stock-up/${id}` as any);
    } catch (e: any) {
      Alert.alert("Couldn't create plan", e?.message ?? "Try again.");
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card className="gap-3">
          <Text className="text-base font-semibold text-ink">Plan a stock-up</Text>
          <Text className="text-xs text-muted">
            Pick how many days you want this batch to cover. We'll compute a target for each
            component and check them off as you log purchases.
          </Text>
          <Field label="How many days?" hint="1–60" error={error}>
            <Input
              value={text}
              onChangeText={(v) => {
                setText(v);
                setError(undefined);
              }}
              keyboardType="number-pad"
              inputMode="numeric"
              placeholder="7"
              autoFocus
            />
          </Field>
          <Field label="Start day" hint="When you'll start feeding this batch. You can stock up until then.">
            <DateField
              value={startDate}
              onChange={setStartDate}
              title="Start day"
              placeholder="Pick a start day"
              minimumDate={startOfDay(new Date())}
              defaultDate={startOfDay(new Date())}
            />
          </Field>
        </Card>

        {preview && (
          <Card className="gap-3">
            <View className="flex-row items-end gap-2">
              <Text className="text-3xl font-bold text-ink">
                {(preview.totalG / 1000).toFixed(2)}
              </Text>
              <Text className="pb-1 text-sm text-muted">kg total target</Text>
            </View>
            <Text className="text-xs text-muted">
              {preview.dailyGrams} g/day × {days} days
            </Text>
            <View className="gap-2 mt-1">
              {ROW_ORDER.map((k) => {
                const v = preview.targets[k];
                if (v <= 0) return null;
                return (
                  <View key={k} className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2">
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ROW_COLOR[k] }} />
                      <Text className="text-sm text-ink">{ROW_LABEL[k]}</Text>
                    </View>
                    <Text className="text-sm font-medium text-ink">{v} g</Text>
                  </View>
                );
              })}
            </View>
          </Card>
        )}

        {hasCarryover && (
          <Card className="gap-2">
            <Text className="text-sm font-semibold text-ink">Carryover from leftovers</Text>
            <Text className="text-xs text-muted">
              These will be added as a starter entry on the new plan, so the targets show them as
              already covered.
            </Text>
            <View className="gap-1 mt-1">
              {ROW_ORDER.map((k) => {
                const v = carryover[k];
                if (v <= 0) return null;
                return (
                  <View key={k} className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2">
                      <View
                        style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ROW_COLOR[k] }}
                      />
                      <Text className="text-sm text-ink">{ROW_LABEL[k]}</Text>
                    </View>
                    <Text className="text-sm font-medium text-ink">{v} g</Text>
                  </View>
                );
              })}
            </View>
          </Card>
        )}

        <Button label="Create plan" onPress={submit} loading={submitting} disabled={!preview} />
        <Button label="Cancel" variant="ghost" onPress={() => router.back()} disabled={submitting} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
