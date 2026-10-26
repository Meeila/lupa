import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";

import { updatePetProfile } from "../../lib/db/queries/pets";
import {
  calculateBarf,
  parseCompositionOverride,
  recommendedPercentRange,
  sliderRange,
} from "../../lib/domain/barf";
import { recomputeStock } from "../../lib/domain/stock";
import { usePet } from "../../lib/hooks/usePets";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { useTranslation } from "react-i18next";
import { PortionSlider } from "../../lib/ui/PortionSlider";

export default function EditPortion() {
  const { t } = useTranslation();
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const id = Number(petId);
  const pet = usePet(id);
  const qc = useQueryClient();

  const [draftPercent, setDraftPercent] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const sliderConfig = useMemo(() => {
    if (!pet.data) return null;
    const range = recommendedPercentRange(pet.data.species, pet.data.birthdate);
    const slider = sliderRange(pet.data.species, pet.data.birthdate);
    return { range, slider };
  }, [pet.data]);

  const baselinePercent = useMemo(() => {
    if (!pet.data) return null;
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
    return calc.percent;
  }, [pet.data]);

  if (pet.isLoading || !pet.data || !sliderConfig || baselinePercent == null) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  const activePet = pet.data;
  const currentPercent = draftPercent ?? baselinePercent;
  const previewGrams = Math.round(activePet.weightG * currentPercent);

  const save = async () => {
    if (draftPercent == null) {
      router.back();
      return;
    }
    setSaving(true);
    try {
      await updatePetProfile(activePet.id, { percentOverride: draftPercent });
      await recomputeStock(activePet.id);
      void qc.invalidateQueries({ queryKey: ["pet", activePet.id] });
      void qc.invalidateQueries({ queryKey: ["pets"] });
      void qc.invalidateQueries({ queryKey: ["stock", activePet.id] });
      router.back();
    } catch (e: any) {
      Alert.alert(t("portion.saveFailed"), e?.message ?? t("common.tryAgain"));
      setSaving(false);
    }
  };

  const resetToRecommended = async () => {
    setSaving(true);
    try {
      await updatePetProfile(activePet.id, { percentOverride: null });
      await recomputeStock(activePet.id);
      void qc.invalidateQueries();
      router.back();
    } catch (e: any) {
      Alert.alert(t("portion.resetFailed"), e?.message ?? t("common.tryAgain"));
      setSaving(false);
    }
  };

  return (
    <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
      <Card className="gap-3">
        <Text className="text-base font-semibold text-ink">
          {t("portion.adjustFor", { name: activePet.name })}
        </Text>
        <Text className="text-xs text-muted">
          {t("portion.sliderHint")}
        </Text>
        <PortionSlider
          value={currentPercent}
          min={sliderConfig.slider.min}
          max={sliderConfig.slider.max}
          recommendedMin={sliderConfig.range.min}
          recommendedMax={sliderConfig.range.max}
          onChange={setDraftPercent}
        />
        <View className="mt-2 flex-row items-end gap-2">
          <Text className="text-3xl font-bold text-ink">{previewGrams}</Text>
          <Text className="pb-1 text-sm text-muted">{t("portion.gramsPerDay")}</Text>
        </View>
      </Card>

      <Button label={saving ? t("portion.saving") : t("common.save")} onPress={save} loading={saving} />
      {activePet.profile.percentOverride != null && (
        <Button
          label={t("portion.resetToRecommended")}
          variant="ghost"
          onPress={resetToRecommended}
          disabled={saving}
        />
      )}
      <Button label={t("common.cancel")} variant="ghost" onPress={() => router.back()} disabled={saving} />
    </ScrollView>
  );
}
