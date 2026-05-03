import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from "react-native";

import { createPetWithProfile } from "../../../lib/db/queries/pets";
import { getSettings, updateSettings } from "../../../lib/db/queries/settings";
import { calculateBarf } from "../../../lib/domain/barf";
import { useOnboardingStore } from "../../../lib/store/onboarding";
import { Button } from "../../../lib/ui/Button";
import { Card } from "../../../lib/ui/Card";
import { Field, Input } from "../../../lib/ui/Field";
import { Pill } from "../../../lib/ui/Pill";
import { SegmentedControl } from "../../../lib/ui/SegmentedControl";
import { PROTEIN_OPTIONS } from "../../../lib/forms/schemas";

const STEPS = ["name", "weight", "age", "diet", "allergies", "proteins", "stock", "review"] as const;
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
        <Progress idx={idx} />
        {step === "name" && <NameStep onNext={goNext} />}
        {step === "weight" && <WeightStep onNext={goNext} />}
        {step === "age" && <AgeStep onNext={goNext} />}
        {step === "diet" && <DietStep onNext={goNext} />}
        {step === "allergies" && <AllergiesStep onNext={goNext} />}
        {step === "proteins" && <ProteinsStep onNext={goNext} />}
        {step === "stock" && <StockStep onNext={goNext} />}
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
  const pet = useOnboardingStore((s) => s.pet);
  const setPet = useOnboardingStore((s) => s.setPet);
  const [error, setError] = useState<string | undefined>();

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">Who are we feeding?</Text>
      <Field label="Pet name" error={error}>
        <Input
          value={pet.name ?? ""}
          onChangeText={(v) => setPet({ name: v })}
          placeholder="e.g. Misty"
          autoFocus
        />
      </Field>
      <Field label="Species">
        <SegmentedControl
          value={pet.species ?? "dog"}
          onChange={(v) => setPet({ species: v })}
          options={[
            { label: "Dog", value: "dog" },
            { label: "Cat", value: "cat" },
          ]}
        />
      </Field>
      <View className="flex-1" />
      <Button
        label="Continue"
        onPress={() => {
          if (!pet.name?.trim()) {
            setError("Give your pet a name");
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
  const pet = useOnboardingStore((s) => s.pet);
  const setPet = useOnboardingStore((s) => s.setPet);
  const [text, setText] = useState(pet.weightG ? gramsToDisplay(pet.weightG, pet.weightUnit ?? "kg") : "");
  const [error, setError] = useState<string | undefined>();

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">Current weight?</Text>
      <Field label="Weight" hint="Used to calculate the daily portion." error={error}>
        <View className="flex-row gap-2">
          <Input
            value={text}
            onChangeText={setText}
            inputMode="decimal"
            keyboardType="decimal-pad"
            placeholder="0.0"
            className="flex-1"
          />
          <View className="w-28">
            <SegmentedControl
              value={pet.weightUnit ?? "kg"}
              onChange={(v) => setPet({ weightUnit: v })}
              options={[
                { label: "kg", value: "kg" },
                { label: "lb", value: "lb" },
              ]}
            />
          </View>
        </View>
      </Field>
      <View className="flex-1" />
      <Button
        label="Continue"
        onPress={() => {
          const value = parseFloat(text.replace(",", "."));
          if (!Number.isFinite(value) || value <= 0) {
            setError("Enter a positive number");
            return;
          }
          const unit = pet.weightUnit ?? "kg";
          const grams = Math.round(unit === "kg" ? value * 1000 : value * 453.592);
          setPet({ weightG: grams });
          onNext();
        }}
      />
    </View>
  );
}

function AgeStep({ onNext }: { onNext: () => void }) {
  const pet = useOnboardingStore((s) => s.pet);
  const setPet = useOnboardingStore((s) => s.setPet);
  const [error, setError] = useState<string | undefined>();

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">Age & lifestyle</Text>
      <Field label="Birthdate" hint="Format: YYYY-MM-DD" error={error}>
        <Input
          value={pet.birthdate ?? ""}
          onChangeText={(v) => setPet({ birthdate: v })}
          placeholder="2022-04-15"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </Field>
      <Field label="Activity level">
        <View className="gap-2">
          <SegmentedControl
            value={pet.activityLevel ?? "moderate"}
            onChange={(v) => setPet({ activityLevel: v })}
            options={[
              { label: "Sedentary", value: "sedentary" },
              { label: "Moderate", value: "moderate" },
              { label: "Active", value: "active" },
            ]}
          />
          <SegmentedControl
            value={pet.activityLevel ?? "moderate"}
            onChange={(v) => setPet({ activityLevel: v })}
            options={[
              { label: "Weight loss", value: "weight_loss" },
              { label: "Weight gain", value: "weight_gain" },
            ]}
          />
        </View>
      </Field>
      <Field label="Neutered / spayed">
        <View className="flex-row items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
          <Text className="text-sm text-ink">Neutered or spayed</Text>
          <Switch
            value={pet.neutered ?? false}
            onValueChange={(v) => setPet({ neutered: v })}
          />
        </View>
      </Field>
      <View className="flex-1" />
      <Button
        label="Continue"
        onPress={() => {
          if (!pet.birthdate || !/^\d{4}-\d{2}-\d{2}$/.test(pet.birthdate)) {
            setError("Use the format YYYY-MM-DD");
            return;
          }
          onNext();
        }}
      />
    </View>
  );
}

function DietStep({ onNext }: { onNext: () => void }) {
  const profile = useOnboardingStore((s) => s.profile);
  const setProfile = useOnboardingStore((s) => s.setProfile);

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">Diet preferences</Text>
      <ToggleRow
        label="First time on raw"
        hint="We'll add gentler ramp-up suggestions later."
        value={profile.firstTimeOnRaw ?? false}
        onChange={(v) => setProfile({ firstTimeOnRaw: v })}
      />
      <ToggleRow
        label="Feed raw meaty bones"
        hint="If off, the bone share rolls into muscle meat."
        value={profile.feedsBones ?? true}
        onChange={(v) => setProfile({ feedsBones: v })}
      />
      <ToggleRow
        label="Include vegetables"
        hint="If off, the veg share rolls into muscle meat."
        value={profile.hasVeggies ?? true}
        onChange={(v) => setProfile({ hasVeggies: v })}
      />
      <View className="flex-1" />
      <Button label="Continue" onPress={onNext} />
    </View>
  );
}

function AllergiesStep({ onNext }: { onNext: () => void }) {
  const allergies = useOnboardingStore((s) => s.allergies);
  const setAllergies = useOnboardingStore((s) => s.setAllergies);
  const [text, setText] = useState("");

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">Any allergies?</Text>
      <Field label="Add an ingredient" hint="Press + to add. Skip if none.">
        <View className="flex-row gap-2">
          <Input
            value={text}
            onChangeText={setText}
            placeholder="e.g. chicken"
            className="flex-1"
          />
          <Button
            label="+"
            variant="secondary"
            onPress={() => {
              const v = text.trim().toLowerCase();
              if (!v || allergies.includes(v)) {
                setText("");
                return;
              }
              setAllergies([...allergies, v]);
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
      <Button label={allergies.length ? "Continue" : "No allergies, continue"} onPress={onNext} />
    </View>
  );
}

function ProteinsStep({ onNext }: { onNext: () => void }) {
  const proteinPrefs = useOnboardingStore((s) => s.proteinPrefs);
  const setProteinPrefs = useOnboardingStore((s) => s.setProteinPrefs);

  const stanceFor = (p: string) => proteinPrefs.find((x) => x.protein === p)?.stance;
  const setStance = (p: string, stance: "prefer" | "avoid" | undefined) => {
    const without = proteinPrefs.filter((x) => x.protein !== p);
    setProteinPrefs(stance ? [...without, { protein: p, stance }] : without);
  };

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">Proteins</Text>
      <Text className="text-sm text-muted">Pick what to prefer or avoid. Tap a row again to clear.</Text>
      <View className="gap-2">
        {PROTEIN_OPTIONS.map((p) => {
          const s = stanceFor(p);
          return (
            <View
              key={p}
              className="flex-row items-center justify-between rounded-2xl border border-border bg-card px-4 py-3"
            >
              <Text className="text-sm capitalize text-ink">{p}</Text>
              <View className="w-44">
                <SegmentedControl
                  value={s ?? ("none" as "prefer" | "avoid" | "none")}
                  onChange={(v) => setStance(p, v === "none" ? undefined : (v as "prefer" | "avoid"))}
                  options={[
                    { label: "—", value: "none" },
                    { label: "Prefer", value: "prefer" },
                    { label: "Avoid", value: "avoid" },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </View>
      <View className="flex-1" />
      <Button label="Continue" onPress={onNext} />
    </View>
  );
}

function StockStep({ onNext }: { onNext: () => void }) {
  const profile = useOnboardingStore((s) => s.profile);
  const setProfile = useOnboardingStore((s) => s.setProfile);
  const [text, setText] = useState(String(profile.daysPerPurchase ?? 7));
  const [error, setError] = useState<string | undefined>();

  return (
    <View className="gap-6">
      <Text className="text-2xl font-bold text-ink">Stocking up</Text>
      <Field
        label="Days per purchase"
        hint="How many days does one batch typically need to last?"
        error={error}
      >
        <Input
          value={text}
          onChangeText={setText}
          keyboardType="number-pad"
          inputMode="numeric"
          placeholder="7"
        />
      </Field>
      <View className="flex-1" />
      <Button
        label="Continue"
        onPress={() => {
          const days = parseInt(text, 10);
          if (!Number.isFinite(days) || days < 1 || days > 60) {
            setError("Pick between 1 and 60 days");
            return;
          }
          setProfile({ daysPerPurchase: days });
          onNext();
        }}
      />
    </View>
  );
}

function ReviewStep() {
  const draft = useOnboardingStore();
  const reset = useOnboardingStore((s) => s.reset);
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
    });
  }, [draft]);

  const totalForBatch = calc && draft.profile.daysPerPurchase
    ? calc.totalForDays(draft.profile.daysPerPurchase)
    : null;

  const submit = async () => {
    if (!draft.pet.name || !draft.pet.species || !draft.pet.weightG || !draft.pet.birthdate) {
      Alert.alert("Missing info", "Go back and complete the earlier steps.");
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
        },
        {
          firstTimeOnRaw: draft.profile.firstTimeOnRaw ?? false,
          feedsBones: draft.profile.feedsBones ?? true,
          hasVeggies: draft.profile.hasVeggies ?? true,
          daysPerPurchase: draft.profile.daysPerPurchase ?? 7,
          dailyGramsOverride: null,
          notes: null,
        },
        { allergyList: draft.allergies, proteinList: draft.proteinPrefs },
      );
      await updateSettings({ activePetId: petId });
      reset();
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message ?? "Try again.");
      setSubmitting(false);
    }
  };

  return (
    <View className="gap-4">
      <Text className="text-2xl font-bold text-ink">Looks good?</Text>
      <Card className="gap-2">
        <Text className="text-base font-semibold text-ink">{draft.pet.name}</Text>
        <Text className="text-sm capitalize text-muted">
          {draft.pet.species} · {gramsToDisplay(draft.pet.weightG ?? 0, draft.pet.weightUnit ?? "kg")} {draft.pet.weightUnit}
        </Text>
        {calc && (
          <View className="mt-2 gap-1">
            <Text className="text-3xl font-bold text-ink">{calc.dailyGrams} g/day</Text>
            <Text className="text-xs text-muted">
              {(calc.percent * 100).toFixed(1)}% of bodyweight
              {calc.isPuppy ? " · puppy band" : ""}
            </Text>
          </View>
        )}
      </Card>
      {totalForBatch && (
        <Card className="gap-1">
          <Text className="text-sm text-muted">Suggested batch ({draft.profile.daysPerPurchase} days)</Text>
          <Text className="text-2xl font-semibold text-ink">{(totalForBatch / 1000).toFixed(2)} kg</Text>
        </Card>
      )}
      {draft.allergies.length > 0 && (
        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">Allergies</Text>
          <View className="flex-row flex-wrap gap-2">
            {draft.allergies.map((a) => <Pill key={a} label={a} tone="bad" />)}
          </View>
        </Card>
      )}
      {draft.proteinPrefs.length > 0 && (
        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">Protein prefs</Text>
          <View className="flex-row flex-wrap gap-2">
            {draft.proteinPrefs.map((p) => (
              <Pill key={p.protein} label={`${p.stance === "prefer" ? "+" : "−"} ${p.protein}`} tone={p.stance === "prefer" ? "good" : "bad"} />
            ))}
          </View>
        </Card>
      )}
      <View className="flex-1" />
      <Button label="Save pet" onPress={submit} loading={submitting} />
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
