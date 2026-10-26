import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  listAllergies,
  replaceAllergies,
  updatePet,
  updatePetProfile,
} from "../../../../lib/db/queries/pets";
import { parseAllergens } from "../../../../lib/domain/allergies";
import type { Animal } from "../../../../lib/domain/animalParts";
import { AllergenPicker } from "../../../../lib/ui/AllergenPicker";
import { RadioGroup } from "../../../../lib/ui/RadioGroup";
import {
  calculateBarf,
  parseCompositionOverride,
  recommendedPercentRange,
  sliderRange,
} from "../../../../lib/domain/barf";
import { recomputeStock } from "../../../../lib/domain/stock";
import { usePet } from "../../../../lib/hooks/usePets";
import { DateField } from "../../../../lib/ui/DateField";
import { Button } from "../../../../lib/ui/Button";
import { Card } from "../../../../lib/ui/Card";
import { Field, Input } from "../../../../lib/ui/Field";
import { PhotoField } from "../../../../lib/ui/PhotoField";
import { PortionSlider } from "../../../../lib/ui/PortionSlider";
import { useTranslation } from "react-i18next";

type Activity = "sedentary" | "moderate" | "active";
type WeightGoal = "maintain" | "weight_loss" | "weight_gain";

export default function EditPet() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const petId = Number(id);
  const pet = usePet(petId);
  const qc = useQueryClient();

  const [name, setName] = useState("");
  const [weightText, setWeightText] = useState("");
  const [birthdate, setBirthdate] = useState<string>("");
  const [activity, setActivity] = useState<Activity>("moderate");
  const [goal, setGoal] = useState<WeightGoal>("maintain");
  const [targetText, setTargetText] = useState("");
  const [feedsBones, setFeedsBones] = useState(true);
  const [hasVeggies, setHasVeggies] = useState(true);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [percentOverride, setPercentOverride] = useState<number | null>(null);
  const [allergens, setAllergens] = useState<Animal[]>([]);

  const storedAllergies = useQuery({
    queryKey: ["allergies", petId],
    queryFn: () => listAllergies(petId),
    enabled: Number.isFinite(petId),
  });

  useEffect(() => {
    if (!storedAllergies.data) return;
    setAllergens(parseAllergens(storedAllergies.data.map((r) => r.ingredient)));
  }, [storedAllergies.data]);

  useEffect(() => {
    if (!pet.data) return;
    setName(pet.data.name);
    setWeightText((pet.data.weightG / 1000).toString());
    setBirthdate(pet.data.birthdate);
    setActivity(pet.data.activityLevel);
    setGoal(pet.data.weightGoal);
    setTargetText(pet.data.targetWeightG ? String(pet.data.targetWeightG / 1000) : "");
    setFeedsBones(pet.data.profile.feedsBones);
    setHasVeggies(pet.data.profile.hasVeggies);
    setPhotoUri(pet.data.photoUri ?? null);
    setPercentOverride(pet.data.profile.percentOverride);
  }, [pet.data]);

  /** Kilograms while typing, grams in the database, null when blank or not wanted. */
  const targetWeightG = (() => {
    if (goal === "maintain") return null;
    const kg = parseFloat(targetText.replace(",", "."));
    return Number.isFinite(kg) && kg > 0 ? Math.round(kg * 1000) : null;
  })();

  // Live preview reacts to all the form fields so the slider's recommended
  // band updates if activity / goal / age changes.
  const previewCalc = useMemo(() => {
    if (!pet.data || !birthdate) return null;
    const weightKg = parseFloat(weightText.replace(",", "."));
    if (!Number.isFinite(weightKg) || weightKg <= 0) return null;
    return calculateBarf({
      species: pet.data.species,
      weightG: Math.round(weightKg * 1000),
      birthdate,
      activityLevel: activity,
      weightGoal: goal,
      targetWeightG,
      feedsBones,
      hasVeggies,
      percentOverride,
      compositionOverride: parseCompositionOverride(pet.data.profile.compositionOverride),
    });
  }, [pet.data, birthdate, weightText, activity, goal, targetWeightG, feedsBones, hasVeggies, percentOverride]);

  const sliderConfig = useMemo(() => {
    if (!pet.data || !birthdate || !previewCalc) return null;
    const range = recommendedPercentRange(pet.data.species, birthdate);
    const slider = sliderRange(pet.data.species, birthdate);
    return { range, slider, currentPercent: percentOverride ?? previewCalc.percent };
  }, [pet.data, birthdate, previewCalc, percentOverride]);

  if (pet.isLoading || !pet.data) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  const save = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert(t("pet.pickName"));
      return;
    }
    const weightKg = parseFloat(weightText.replace(",", "."));
    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      Alert.alert(t("pet.invalidWeight"));
      return;
    }
    if (!birthdate || !/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) {
      Alert.alert(t("pet.pickBirthdate"));
      return;
    }
    await updatePet(petId, {
      name: trimmedName,
      weightG: Math.round(weightKg * 1000),
      birthdate,
      activityLevel: activity,
      weightGoal: goal,
      targetWeightG,
      photoUri,
    });
    await updatePetProfile(petId, {
      feedsBones,
      hasVeggies,
      percentOverride,
      // The legacy gram override is no longer surfaced in the UI; clear it
      // when the user saves so the slider is the single source of truth.
      dailyGramsOverride: null,
    });
    // Rewrites the rows as animal keys, which also retires any free text saved
    // before the pills existed.
    await replaceAllergies(petId, allergens);
    await recomputeStock(petId);
    void qc.invalidateQueries();
    // Opened from the pet page there is somewhere to go back to; reached
    // straight (a deep link, or a tab restored onto this screen) there is not,
    // and Save would otherwise look like it did nothing.
    if (router.canGoBack()) router.back();
    else router.replace(`/(tabs)/pets/${petId}` as any);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 120 }}>
        <Card className="gap-4">
          <PhotoField
            uri={photoUri}
            species={pet.data.species}
            onChange={setPhotoUri}
          />
        </Card>
        <Card className="gap-3">
          <Field label={t("pet.name")}>
            <Input value={name} onChangeText={setName} placeholder={t("pet.namePlaceholder")} />
          </Field>
          <Field label={t("pet.weightKg")}>
            <Input value={weightText} onChangeText={setWeightText} keyboardType="decimal-pad" />
          </Field>
          <Field label={t("pet.birthdate")}>
            <DateField value={birthdate} onChange={setBirthdate} />
          </Field>
          {/* Same controls as onboarding: the labels outgrew a segmented control. */}
          <Field label={t("pet.activity")}>
            <RadioGroup
              value={activity}
              onChange={setActivity}
              options={[
                {
                  label: t("activity.sedentary"),
                  description: t("activity.sedentaryHint"),
                  value: "sedentary",
                },
                {
                  label: t("activity.moderate"),
                  description: t("activity.moderateHint"),
                  value: "moderate",
                },
                {
                  label: t("activity.active"),
                  description: t("activity.activeHint"),
                  value: "active",
                },
              ]}
            />
          </Field>
          <Field label={t("wizard2.weightGoalQuestion")}>
            <RadioGroup
              value={goal}
              onChange={setGoal}
              options={[
                { label: t("goal.maintain"), value: "maintain" },
                { label: t("goal.weight_loss"), value: "weight_loss" },
                { label: t("goal.weight_gain"), value: "weight_gain" },
              ]}
            />
          </Field>
          {/* The portion is a percentage of this weight once a goal is set. */}
          {goal !== "maintain" && (
            <Field label={t("pet.targetWeight")} hint={t("pet.targetWeightHint")}>
              <Input
                value={targetText}
                onChangeText={setTargetText}
                keyboardType="decimal-pad"
                placeholder={t("pet.targetWeightPlaceholder")}
              />
            </Field>
          )}
        </Card>

        <Card className="gap-3">
          <Text className="text-sm font-semibold text-ink">{t("recipe.allergies")}</Text>
          <Text className="text-xs text-muted">{t("allergy.hint")}</Text>
          <AllergenPicker value={allergens} onChange={setAllergens} />
        </Card>

        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-ink">{t("pet.feedRawMeatyBones")}</Text>
            <Switch value={feedsBones} onValueChange={setFeedsBones} />
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-ink">{t("pet.includeVegetables")}</Text>
            <Switch value={hasVeggies} onValueChange={setHasVeggies} />
          </View>
        </Card>

        {sliderConfig && previewCalc && (
          <Card className="gap-3">
            <Text className="text-sm font-semibold text-ink">{t("pet.dailyPortion")}</Text>
            <Text className="text-xs text-muted">{t("recipe.sliderHint")}</Text>
            <PortionSlider
              value={sliderConfig.currentPercent}
              min={sliderConfig.slider.min}
              max={sliderConfig.slider.max}
              recommendedMin={sliderConfig.range.min}
              recommendedMax={sliderConfig.range.max}
              onChange={setPercentOverride}
            />
            <View className="flex-row items-end gap-2">
              <Text className="text-3xl font-bold text-ink">{previewCalc.dailyGrams}</Text>
              <Text className="pb-1 text-sm text-muted">{t("portion.gramsPerDay")}</Text>
            </View>
            {percentOverride != null && (
              <Button
                label={t("portion.resetToRecommended")}
                variant="ghost"
                onPress={() => setPercentOverride(null)}
              />
            )}
          </Card>
        )}

        <Button label={t("common.save")} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
