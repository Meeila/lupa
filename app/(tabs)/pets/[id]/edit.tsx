import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { updatePet, updatePetProfile } from "../../../../lib/db/queries/pets";
import {
  calculateBarf,
  parseCompositionOverride,
  recommendedPercentRange,
  sliderRange,
} from "../../../../lib/domain/barf";
import { recomputeStock } from "../../../../lib/domain/stock";
import { usePet } from "../../../../lib/hooks/usePets";
import { BirthdateField } from "../../../../lib/ui/BirthdateField";
import { Button } from "../../../../lib/ui/Button";
import { Card } from "../../../../lib/ui/Card";
import { Field, Input } from "../../../../lib/ui/Field";
import { PhotoField } from "../../../../lib/ui/PhotoField";
import { PortionSlider } from "../../../../lib/ui/PortionSlider";
import { SegmentedControl } from "../../../../lib/ui/SegmentedControl";

type Activity = "sedentary" | "moderate" | "active";
type WeightGoal = "maintain" | "weight_loss" | "weight_gain";
type StoredActivity = Activity | "weight_loss" | "weight_gain";

function decompose(raw: StoredActivity): { activity: Activity; goal: WeightGoal } {
  if (raw === "weight_loss" || raw === "weight_gain") {
    return { activity: "moderate", goal: raw };
  }
  return { activity: raw, goal: "maintain" };
}

function compose(activity: Activity, goal: WeightGoal): StoredActivity {
  return goal === "maintain" ? activity : goal;
}

export default function EditPet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const petId = Number(id);
  const pet = usePet(petId);
  const qc = useQueryClient();

  const [name, setName] = useState("");
  const [weightText, setWeightText] = useState("");
  const [birthdate, setBirthdate] = useState<string>("");
  const [activity, setActivity] = useState<Activity>("moderate");
  const [goal, setGoal] = useState<WeightGoal>("maintain");
  const [feedsBones, setFeedsBones] = useState(true);
  const [hasVeggies, setHasVeggies] = useState(true);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [percentOverride, setPercentOverride] = useState<number | null>(null);

  useEffect(() => {
    if (!pet.data) return;
    setName(pet.data.name);
    setWeightText((pet.data.weightG / 1000).toString());
    setBirthdate(pet.data.birthdate);
    const { activity: a, goal: g } = decompose(pet.data.activityLevel);
    setActivity(a);
    setGoal(g);
    setFeedsBones(pet.data.profile.feedsBones);
    setHasVeggies(pet.data.profile.hasVeggies);
    setPhotoUri(pet.data.photoUri ?? null);
    setPercentOverride(pet.data.profile.percentOverride);
  }, [pet.data]);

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
      activityLevel: compose(activity, goal),
      feedsBones,
      hasVeggies,
      percentOverride,
      compositionOverride: parseCompositionOverride(pet.data.profile.compositionOverride),
    });
  }, [pet.data, birthdate, weightText, activity, goal, feedsBones, hasVeggies, percentOverride]);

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
      Alert.alert("Pick a name");
      return;
    }
    const weightKg = parseFloat(weightText.replace(",", "."));
    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      Alert.alert("Invalid weight");
      return;
    }
    if (!birthdate || !/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) {
      Alert.alert("Pick a birthdate");
      return;
    }
    await updatePet(petId, {
      name: trimmedName,
      weightG: Math.round(weightKg * 1000),
      birthdate,
      activityLevel: compose(activity, goal),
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
    await recomputeStock(petId);
    void qc.invalidateQueries();
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card className="gap-4">
          <PhotoField
            uri={photoUri}
            species={pet.data.species}
            onChange={setPhotoUri}
          />
        </Card>
        <Card className="gap-3">
          <Field label="Name">
            <Input value={name} onChangeText={setName} placeholder="e.g. Misty" />
          </Field>
          <Field label="Weight (kg)">
            <Input value={weightText} onChangeText={setWeightText} keyboardType="decimal-pad" />
          </Field>
          <Field label="Birthdate">
            <BirthdateField value={birthdate} onChange={setBirthdate} />
          </Field>
          <Field label="Activity">
            <SegmentedControl
              value={activity}
              onChange={setActivity}
              options={[
                { label: "Sedentary", value: "sedentary" },
                { label: "Moderate", value: "moderate" },
                { label: "Active", value: "active" },
              ]}
            />
          </Field>
          <Field label="Weight goal">
            <SegmentedControl
              value={goal}
              onChange={setGoal}
              options={[
                { label: "Weight loss", value: "weight_loss" },
                { label: "Maintain", value: "maintain" },
                { label: "Weight gain", value: "weight_gain" },
              ]}
            />
          </Field>
        </Card>

        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-ink">Feed raw meaty bones</Text>
            <Switch value={feedsBones} onValueChange={setFeedsBones} />
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-ink">Include vegetables</Text>
            <Switch value={hasVeggies} onValueChange={setHasVeggies} />
          </View>
        </Card>

        {sliderConfig && previewCalc && (
          <Card className="gap-3">
            <Text className="text-sm font-semibold text-ink">Daily portion</Text>
            <Text className="text-xs text-muted">
              Drag the slider to fine-tune. The purple band is the recommended range for this pet.
            </Text>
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
              <Text className="pb-1 text-sm text-muted">grams / day</Text>
            </View>
            {percentOverride != null && (
              <Button
                label="Reset to recommended"
                variant="ghost"
                onPress={() => setPercentOverride(null)}
              />
            )}
          </Card>
        )}

        <Button label="Save" onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
