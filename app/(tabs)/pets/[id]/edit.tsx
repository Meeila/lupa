import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";

import { updatePet, updatePetProfile } from "../../../../lib/db/queries/pets";
import { recomputeStock } from "../../../../lib/domain/stock";
import { usePet } from "../../../../lib/hooks/usePets";
import { Button } from "../../../../lib/ui/Button";
import { Card } from "../../../../lib/ui/Card";
import { Field, Input } from "../../../../lib/ui/Field";
import { SegmentedControl } from "../../../../lib/ui/SegmentedControl";

export default function EditPet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const petId = Number(id);
  const pet = usePet(petId);
  const qc = useQueryClient();

  const [weightText, setWeightText] = useState("");
  const [activity, setActivity] = useState<"sedentary" | "moderate" | "active" | "weight_loss" | "weight_gain">("moderate");
  const [feedsBones, setFeedsBones] = useState(true);
  const [hasVeggies, setHasVeggies] = useState(true);
  const [overrideText, setOverrideText] = useState("");

  useEffect(() => {
    if (!pet.data) return;
    setWeightText((pet.data.weightG / 1000).toString());
    setActivity(pet.data.activityLevel);
    setFeedsBones(pet.data.profile.feedsBones);
    setHasVeggies(pet.data.profile.hasVeggies);
    setOverrideText(pet.data.profile.dailyGramsOverride?.toString() ?? "");
  }, [pet.data]);

  if (pet.isLoading || !pet.data) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  const save = async () => {
    const weightKg = parseFloat(weightText.replace(",", "."));
    if (!Number.isFinite(weightKg) || weightKg <= 0) {
      Alert.alert("Invalid weight");
      return;
    }
    const overrideRaw = overrideText.trim();
    const override = overrideRaw ? parseInt(overrideRaw, 10) : null;
    if (overrideRaw && (!Number.isFinite(override) || (override as number) <= 0)) {
      Alert.alert("Invalid override");
      return;
    }
    await updatePet(petId, {
      weightG: Math.round(weightKg * 1000),
      activityLevel: activity,
    });
    await updatePetProfile(petId, {
      feedsBones,
      hasVeggies,
      dailyGramsOverride: override,
    });
    await recomputeStock(petId);
    void qc.invalidateQueries();
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card className="gap-3">
          <Field label="Weight (kg)">
            <Input value={weightText} onChangeText={setWeightText} keyboardType="decimal-pad" />
          </Field>
          <Field label="Activity">
            <View className="gap-2">
              <SegmentedControl
                value={activity}
                onChange={setActivity}
                options={[
                  { label: "Sedentary", value: "sedentary" },
                  { label: "Moderate", value: "moderate" },
                  { label: "Active", value: "active" },
                ]}
              />
              <SegmentedControl
                value={activity}
                onChange={setActivity}
                options={[
                  { label: "Weight loss", value: "weight_loss" },
                  { label: "Weight gain", value: "weight_gain" },
                ]}
              />
            </View>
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

        <Card>
          <Field
            label="Daily portion override (g)"
            hint="Leave blank to use the calculated value."
          >
            <Input
              value={overrideText}
              onChangeText={setOverrideText}
              keyboardType="number-pad"
              placeholder={`Calculated: ${Math.round(pet.data.weightG * 0.025)} g`}
            />
          </Field>
        </Card>

        <Button label="Save" onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
