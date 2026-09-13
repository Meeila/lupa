import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from "react-native";

import { createPetWithProfile } from "../../../lib/db/queries/pets";
import { getSettings, updateSettings } from "../../../lib/db/queries/settings";
import {
  ageMonths,
  calculateBarf,
  compositionFor,
  recommendedPercentRange,
  sliderRange,
} from "../../../lib/domain/barf";
import { useOnboardingStore } from "../../../lib/store/onboarding";
import { DateField } from "../../../lib/ui/DateField";
import { Button } from "../../../lib/ui/Button";
import { Card } from "../../../lib/ui/Card";
import { Field, Input } from "../../../lib/ui/Field";
import { PhotoField } from "../../../lib/ui/PhotoField";
import { Pill } from "../../../lib/ui/Pill";
import { PortionSlider } from "../../../lib/ui/PortionSlider";
import { RecipeEditor } from "../../../lib/ui/RecipeEditor";
import { SegmentedControl } from "../../../lib/ui/SegmentedControl";
import { RadioGroup } from "../../../lib/ui/RadioGroup";
import { useTranslation } from "react-i18next";
const STEPS = ["name", "weight", "age", "diet", "allergies", "review"] as const;
type Step = (typeof STEPS)[number];

function isStep(s: string | undefined): s is Step {
  return STEPS.includes(s as Step);
}

export default function OnboardingPetStep() {
  const params = useLocalSearchParams<{ step: string }>();
  const step: Step = isStep(params.step) ? params.step : "name";
  const idx = STEPS.indexOf(step);

  const goNext = () => {
    if (idx < STEPS.length - 1) router.push(`/(onboarding)/pet/${STEPS[idx + 1]}`);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        {step !== "review" && <Progress idx={idx} />}
        {step === "name" && <NameStep onNext={goNext} />}
        {step === "weight" && <WeightStep onNext={goNext} />}
        {step === "age" && <AgeStep onNext={goNext} />}
        {step === "diet" && <DietStep onNext={goNext} />}
        {step === "allergies" && <AllergiesStep onNext={goNext} />}
        {step === "review" && <ReviewStep />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Progress({ idx }: { idx: number }) {
  return (
    <View className="flex-row gap-1">
      {STEPS.map((_, i) => (
        <View
          key={i}
          className={`h-1 flex-1 rounded-full ${i <= idx ? "bg-brand" : "bg-border"}`}
        />
      ))}
    </View>
  );
}

function NameStep({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation();
  const pet = useOnboardingStore((s) => s.pet);
  const setPet = useOnboardingStore((s) => s.setPet);
  const [error, setError] = useState<string | undefined>();

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">{t("wizard.whoAreWeFeeding")}</Text>
      <PhotoField
        uri={pet.photoUri}
        species={pet.species}
        onChange={(uri) => setPet({ photoUri: uri })}
      />
      <Field label={t("wizard.petName")} error={error}>
        <Input
          value={pet.name ?? ""}
          onChangeText={(v) => setPet({ name: v })}
          placeholder={t("pet.namePlaceholder")}
          autoFocus
        />
      </Field>
      <Field label={t("wizard.species")}>
        <SegmentedControl
          value={pet.species ?? "dog"}
          onChange={(v) => setPet({ species: v })}
          options={[
            { label: t("wizard.dog"), value: "dog" },
            { label: t("wizard.cat"), value: "cat" },
          ]}
        />
      </Field>
      <View className="flex-1" />
      <Button
        label={t("wizard.continue")}
        onPress={() => {
          if (!pet.name?.trim()) {
            setError(t("wizard.giveAName"));
            return;
          }
          if (!pet.species) setPet({ species: "dog" });
          onNext();
        }}
      />
    </View>
  );
}

function WeightStep({ onNext }: { onNext: () => void }) {
  const { t, i18n } = useTranslation();
  const pet = useOnboardingStore((s) => s.pet);
  const setPet = useOnboardingStore((s) => s.setPet);
  const [text, setText] = useState(pet.weightG ? gramsToDisplay(pet.weightG, pet.weightUnit ?? "kg") : "");
  const [error, setError] = useState<string | undefined>();

  // Pounds are an English-market concern. A Polish user gets kilograms and no
  // choice to make — and, importantly, no way to leave lb selected by accident.
  const showUnits = i18n.language === "en";
  const unit = showUnits ? (pet.weightUnit ?? "kg") : "kg";

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">{t("wizard.currentWeight")}</Text>
      <Field
        // With no unit to choose, the label has to say which one it wants.
        label={showUnits ? t("wizard.weight") : t("pet.weightKg")}
        hint={t("wizard.weightHint")}
        error={error}
      >
        <View className="flex-row gap-2">
          <Input
            value={text}
            onChangeText={setText}
            inputMode="decimal"
            keyboardType="decimal-pad"
            placeholder="0.0"
            className="flex-1"
          />
          {showUnits && (
            <View className="w-28">
              <SegmentedControl
                value={unit}
                onChange={(v) => setPet({ weightUnit: v })}
                options={[
                  { label: "kg", value: "kg" },
                  { label: "lb", value: "lb" },
                ]}
              />
            </View>
          )}
        </View>
      </Field>
      <View className="flex-1" />
      <Button
        label={t("wizard.continue")}
        onPress={() => {
          const value = parseFloat(text.replace(",", "."));
          if (!Number.isFinite(value) || value <= 0) {
            setError(t("wizard.positiveNumber"));
            return;
          }
          const grams = Math.round(unit === "kg" ? value * 1000 : value * 453.592);
          setPet({ weightG: grams });
          onNext();
        }}
      />
    </View>
  );
}

type Activity = "sedentary" | "moderate" | "active";
type WeightGoal = "maintain" | "weight_loss" | "weight_gain";

function decomposeActivity(raw: string | undefined): { activity: Activity; goal: WeightGoal } {
  if (raw === "weight_loss" || raw === "weight_gain") {
    return { activity: "moderate", goal: raw };
  }
  if (raw === "sedentary" || raw === "active") {
    return { activity: raw, goal: "maintain" };
  }
  return { activity: "moderate", goal: "maintain" };
}

function composeActivity(activity: Activity, goal: WeightGoal): Activity | "weight_loss" | "weight_gain" {
  return goal === "maintain" ? activity : goal;
}

function AgeStep({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation();
  const pet = useOnboardingStore((s) => s.pet);
  const setPet = useOnboardingStore((s) => s.setPet);
  const [error, setError] = useState<string | undefined>();

  const { activity, goal } = decomposeActivity(pet.activityLevel);

  const setActivity = (v: Activity) => setPet({ activityLevel: composeActivity(v, goal) });
  const setGoal = (v: WeightGoal) => setPet({ activityLevel: composeActivity(activity, v) });

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">{t("wizard.ageAndLifestyle")}</Text>
      <Field label={t("pet.birthdate")} error={error}>
        <DateField
          value={pet.birthdate}
          onChange={(v) => {
            setPet({ birthdate: v });
            setError(undefined);
          }}
        />
      </Field>
      <Field label={t("wizard.activityLevel")}>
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
      <Field label={t("wizard.neuteredField")}>
        <View className="flex-row items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
          <Text className="text-sm text-ink">{t("wizard.neuteredLabel")}</Text>
          <Switch
            value={pet.neutered ?? false}
            onValueChange={(v) => setPet({ neutered: v })}
          />
        </View>
      </Field>
      <View className="flex-1" />
      <Button
        label={t("wizard.continue")}
        onPress={() => {
          if (!pet.birthdate || !/^\d{4}-\d{2}-\d{2}$/.test(pet.birthdate)) {
            setError(t("pet.pickBirthdate"));
            return;
          }
          onNext();
        }}
      />
    </View>
  );
}

function DietStep({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation();
  const profile = useOnboardingStore((s) => s.profile);
  const setProfile = useOnboardingStore((s) => s.setProfile);

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">{t("wizard.dietPreferences")}</Text>
      <ToggleRow
        label={t("wizard.firstTimeRaw")}
        hint={t("wizard2.firstTimeRawHint")}
        value={profile.firstTimeOnRaw ?? false}
        onChange={(v) => setProfile({ firstTimeOnRaw: v })}
      />
      <ToggleRow
        label={t("pet.feedRawMeatyBones")}
        hint={t("wizard.bonesHint")}
        value={profile.feedsBones ?? true}
        onChange={(v) => setProfile({ feedsBones: v })}
      />
      <ToggleRow
        label={t("pet.includeVegetables")}
        hint={t("wizard.vegHint")}
        value={profile.hasVeggies ?? true}
        onChange={(v) => setProfile({ hasVeggies: v })}
      />
      <View className="flex-1" />
      <Button label={t("wizard.continue")} onPress={onNext} />
    </View>
  );
}

function AllergiesStep({ onNext }: { onNext: () => void }) {
  const { t } = useTranslation();
  const allergies = useOnboardingStore((s) => s.allergies);
  const setAllergies = useOnboardingStore((s) => s.setAllergies);
  const [text, setText] = useState("");
  const trimmed = text.trim().toLowerCase();
  const canAdd = trimmed.length > 0 && !allergies.includes(trimmed);

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">{t("wizard.anyAllergies")}</Text>
      <Field label={t("wizard.addIngredient")} hint={t("wizard.addIngredientHint")}>
        <View className="flex-row gap-2">
          <Input
            value={text}
            onChangeText={setText}
            placeholder={t("wizard.allergyPlaceholder")}
            className="flex-1"
          />
          <Button
            label="+"
            // Nothing to add until something is typed, and nothing to add twice.
            variant={canAdd ? "primary" : "secondary"}
            disabled={!canAdd}
            onPress={() => {
              setAllergies([...allergies, text.trim().toLowerCase()]);
              setText("");
            }}
            className="w-14"
          />
        </View>
      </Field>
      <View className="flex-row flex-wrap gap-2">
        {allergies.map((a) => (
          <View key={a} className="flex-row items-center gap-2 rounded-full bg-bad/10 px-3 py-1.5">
            <Text className="text-xs font-semibold text-bad">{a}</Text>
            <Text
              className="text-xs text-bad"
              onPress={() => setAllergies(allergies.filter((x) => x !== a))}
            >
              ×
            </Text>
          </View>
        ))}
      </View>
      <View className="flex-1" />
      <Button label={allergies.length ? t("wizard.continue") : t("wizard.noAllergiesContinue")} onPress={onNext} />
    </View>
  );
}

function ReviewStep() {
  const { t } = useTranslation();
  const draft = useOnboardingStore();
  const reset = useOnboardingStore((s) => s.reset);
  const setCompositionOverride = useOnboardingStore((s) => s.setCompositionOverride);
  const [submitting, setSubmitting] = useState(false);

  const calc = useMemo(() => {
    if (!draft.pet.weightG || !draft.pet.birthdate || !draft.pet.species) return null;
    return calculateBarf({
      species: draft.pet.species,
      weightG: draft.pet.weightG,
      birthdate: draft.pet.birthdate,
      activityLevel: draft.pet.activityLevel ?? "moderate",
      feedsBones: draft.profile.feedsBones ?? true,
      hasVeggies: draft.profile.hasVeggies ?? true,
      percentOverride: draft.profile.percentOverride,
      compositionOverride: draft.compositionOverride,
    });
  }, [draft]);

  const sliderConfig = useMemo(() => {
    if (!draft.pet.birthdate || !draft.pet.species) return null;
    const range = recommendedPercentRange(draft.pet.species, draft.pet.birthdate);
    const slider = sliderRange(draft.pet.species, draft.pet.birthdate);
    const currentPercent = calc?.percent ?? range.default;
    return { range, slider, currentPercent };
  }, [draft.pet.birthdate, draft.pet.species, calc?.percent]);

  const defaultRatios = useMemo(() => {
    if (!draft.pet.birthdate || !draft.pet.species) return null;
    const months = ageMonths(draft.pet.birthdate);
    const isPuppy = months < 12;
    return compositionFor(
      draft.pet.species,
      draft.profile.feedsBones ?? true,
      draft.profile.hasVeggies ?? true,
      isPuppy,
    );
  }, [draft.pet.birthdate, draft.pet.species, draft.profile.feedsBones, draft.profile.hasVeggies]);

  const submit = async () => {
    if (!draft.pet.name || !draft.pet.species || !draft.pet.weightG || !draft.pet.birthdate) {
      Alert.alert(t("wizard.missingInfoTitle"), t("wizard.missingInfoBody"));
      return;
    }
    setSubmitting(true);
    try {
      const petId = await createPetWithProfile(
        {
          name: draft.pet.name,
          species: draft.pet.species,
          weightG: draft.pet.weightG,
          weightUnit: draft.pet.weightUnit ?? "kg",
          birthdate: draft.pet.birthdate,
          activityLevel: draft.pet.activityLevel ?? "moderate",
          neutered: draft.pet.neutered ?? false,
          photoUri: draft.pet.photoUri ?? null,
        },
        {
          firstTimeOnRaw: draft.profile.firstTimeOnRaw ?? false,
          feedsBones: draft.profile.feedsBones ?? true,
          hasVeggies: draft.profile.hasVeggies ?? true,
          daysPerPurchase: draft.profile.daysPerPurchase ?? 7,
          dailyGramsOverride: null,
          percentOverride: draft.profile.percentOverride ?? null,
          compositionOverride: draft.compositionOverride
            ? JSON.stringify(draft.compositionOverride)
            : null,
          notes: null,
        },
        { allergyList: draft.allergies },
      );
      await updateSettings({ activePetId: petId });
      reset();
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert(t("portion.saveFailed"), e?.message ?? t("common.tryAgain"));
      setSubmitting(false);
    }
  };

  return (
    <View className="gap-4">
      <Text className="text-2xl font-bold text-ink">{t("wizard.dailyRecipe")}</Text>
      <Card className="gap-2">
        <Text className="text-base font-semibold text-ink">{draft.pet.name}</Text>
        <Text className="text-sm text-muted">
          {t(draft.pet.species === "cat" ? "wizard.cat" : "wizard.dog")} ·{" "}
          {gramsToDisplay(draft.pet.weightG ?? 0, draft.pet.weightUnit ?? "kg")}{" "}
          {draft.pet.weightUnit}
        </Text>
        {calc && (
          <View className="mt-2 gap-1">
            <Text className="text-3xl font-bold text-ink">
              {t("wizard.gramsPerDay", { grams: calc.dailyGrams })}
            </Text>
            <Text className="text-xs text-muted">
              {t("recipe.percentValue", { pct: (calc.percent * 100).toFixed(1) })}
              {calc.isPuppy ? t("recipe.puppyBand") : ""}
            </Text>
          </View>
        )}
      </Card>

      {sliderConfig && (
        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">{t("recipe.percentOfBodyweight")}</Text>
          <Text className="text-xs text-muted">
            {t("recipe.sliderHint")}
          </Text>
          <PortionSlider
            value={sliderConfig.currentPercent}
            min={sliderConfig.slider.min}
            max={sliderConfig.slider.max}
            recommendedMin={sliderConfig.range.min}
            recommendedMax={sliderConfig.range.max}
            onChange={(v) => useOnboardingStore.getState().setProfile({ percentOverride: v })}
          />
        </Card>
      )}

      {calc && defaultRatios && (
        <Card className="gap-3">
          <Text className="text-sm font-semibold text-ink">{t("wizard.adjustEachComponent")}</Text>
          <Text className="text-xs text-muted">
            {t("recipe.adjustHint")}
          </Text>
          <RecipeEditor
            value={draft.compositionOverride ?? defaultRatios}
            defaults={defaultRatios}
            dailyGrams={calc.dailyGrams}
            onChange={(next) => {
              const isDefault =
                Math.abs(next.muscle - defaultRatios.muscle) < 0.001 &&
                Math.abs(next.bone - defaultRatios.bone) < 0.001 &&
                Math.abs(next.organs - defaultRatios.organs) < 0.001 &&
                Math.abs(next.liver - defaultRatios.liver) < 0.001 &&
                Math.abs(next.veg - defaultRatios.veg) < 0.001 &&
                Math.abs(next.fruits - defaultRatios.fruits) < 0.001;
              setCompositionOverride(isDefault ? null : next);
            }}
          />
        </Card>
      )}

      {draft.allergies.length > 0 && (
        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">{t("recipe.allergies")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {draft.allergies.map((a) => <Pill key={a} label={a} tone="bad" />)}
          </View>
        </Card>
      )}
      <View className="flex-1" />
      <Button label={t("wizard.saveRecipe")} onPress={submit} loading={submitting} />
    </View>
  );
}

function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View className="flex-row items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
      <View className="flex-1 pr-3">
        <Text className="text-sm font-medium text-ink">{label}</Text>
        {hint ? <Text className="text-xs text-muted">{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

function gramsToDisplay(grams: number, unit: "kg" | "lb"): string {
  if (unit === "lb") return (grams / 453.592).toFixed(1);
  return (grams / 1000).toFixed(grams % 1000 === 0 ? 0 : 2);
}
