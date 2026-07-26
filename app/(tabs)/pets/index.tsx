import { FontAwesome6 } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { PetWithProfile } from "../../../lib/db/queries/pets";
import { listActivePets } from "../../../lib/db/queries/pets";
import { getSettings, updateSettings } from "../../../lib/db/queries/settings";
import { calculateBarf, parseCompositionOverride } from "../../../lib/domain/barf";
import { recomputeAllPets } from "../../../lib/domain/stock";
import { usePets } from "../../../lib/hooks/usePets";
import { Button } from "../../../lib/ui/Button";
import { Card } from "../../../lib/ui/Card";
import { Field, Input } from "../../../lib/ui/Field";
import { PhotoAvatar } from "../../../lib/ui/PhotoAvatar";
import { SegmentedControl } from "../../../lib/ui/SegmentedControl";

const INK = "#410600";
const MUTED = "#ab6b43";
const ACCENT = "#fd4900";

export default function Profile() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const pets = usePets();
  const settings = useQuery({ queryKey: ["settings"], queryFn: getSettings });

  const saveSettings = async (patch: Parameters<typeof updateSettings>[0]) => {
    await updateSettings(patch);
    const activePets = await listActivePets();
    if (activePets.length) await recomputeAllPets(activePets.map((p) => p.id));
    void qc.invalidateQueries();
  };

  if (pets.isLoading || settings.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ScrollView
      className="bg-bg"
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingHorizontal: 20,
        paddingBottom: 120,
        gap: 16,
      }}
    >
      <SectionTitle label="Your pets" />
      {(pets.data ?? []).map((pet) => (
        <PetRow key={pet.id} pet={pet} />
      ))}
      {(pets.data ?? []).length === 0 && (
        <Card>
          <Text className="text-sm text-muted">No pets yet.</Text>
        </Card>
      )}

      <SectionTitle label="Settings" />
      <Card className="gap-3">
        <Text style={{ fontSize: 13, fontWeight: "600", color: INK }}>Default weight unit</Text>
        <SegmentedControl
          value={settings.data?.weightUnitDefault ?? "kg"}
          onChange={(unit) => void saveSettings({ weightUnitDefault: unit })}
          options={[
            { label: "Kilograms", value: "kg" },
            { label: "Pounds", value: "lb" },
          ]}
        />
      </Card>

      <SectionTitle label="Reminders" />
      <ReminderCard
        leadDays={settings.data?.notifLeadDays ?? 3}
        hour={settings.data?.notifHour ?? 9}
        onSave={(leadDays, hour) => void saveSettings({ notifLeadDays: leadDays, notifHour: hour })}
      />

      <View className="mt-6 items-center">
        <Text className="text-xs text-muted">BARF v0.1 · all data stored on this device</Text>
      </View>
    </ScrollView>
  );
}

function SectionTitle({ label }: { label: string }) {
  return <Text style={{ fontSize: 20, fontWeight: "700", color: INK }}>{label}</Text>;
}

function PetRow({ pet }: { pet: PetWithProfile }) {
  const calc = useMemo(
    () =>
      calculateBarf({
        species: pet.species,
        weightG: pet.weightG,
        birthdate: pet.birthdate,
        activityLevel: pet.activityLevel,
        feedsBones: pet.profile.feedsBones,
        hasVeggies: pet.profile.hasVeggies,
        override: pet.profile.dailyGramsOverride,
        percentOverride: pet.profile.percentOverride,
        compositionOverride: parseCompositionOverride(pet.profile.compositionOverride),
      }),
    [pet],
  );

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => router.push(`/(tabs)/pets/${pet.id}` as any)}
    >
      <Card className="flex-row items-center justify-between py-6">
        <View className="flex-row items-center gap-2 flex-1">
          <PhotoAvatar uri={pet.photoUri} species={pet.species} size={40} shape="square" />
          <View className="flex-1">
            <Text style={{ fontSize: 17, fontWeight: "600", color: INK }}>{pet.name}</Text>
            <Text style={{ fontSize: 12, color: MUTED }}>Daily portion: {calc.dailyGrams}g</Text>
          </View>
        </View>
        <FontAwesome6 name="chevron-right" size={14} color={ACCENT} />
      </Card>
    </TouchableOpacity>
  );
}

function formatReminder(leadDays: number, hour: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const ampm = hour < 12 ? "am" : "pm";
  const when =
    leadDays === 0 ? "On runout day" : leadDays === 1 ? "1 day before" : `${leadDays} days before`;
  return `${when} at ${h12}:00 ${ampm}`;
}

function ReminderCard({
  leadDays,
  hour,
  onSave,
}: {
  leadDays: number;
  hour: number;
  onSave: (leadDays: number, hour: number) => void;
}) {
  const enabled = leadDays >= 0;
  const [editing, setEditing] = useState(false);
  const [leadText, setLeadText] = useState(String(enabled ? leadDays : 2));
  const [hourText, setHourText] = useState(String(hour));

  const save = () => {
    const lead = parseInt(leadText, 10);
    const h = parseInt(hourText, 10);
    if (!Number.isFinite(lead) || lead < 0 || lead > 14) {
      Alert.alert("Lead days must be 0–14");
      return;
    }
    if (!Number.isFinite(h) || h < 0 || h > 23) {
      Alert.alert("Hour must be 0–23");
      return;
    }
    onSave(lead, h);
    setEditing(false);
  };

  return (
    <Card className="gap-1">
      {enabled && (
        <View
          className="flex-row items-center justify-between border-b border-border"
          style={{ paddingTop: 4, paddingBottom: 12 }}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              setLeadText(String(leadDays));
              setHourText(String(hour));
              setEditing(true);
            }}
            className="flex-row items-center gap-2 flex-1"
          >
            <FontAwesome6 name="bell" solid size={16} color={INK} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: INK }}>
              {formatReminder(leadDays, hour)}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityLabel="Remove reminder"
            hitSlop={8}
            onPress={() => onSave(-1, hour)}
          >
            <FontAwesome6 name="xmark" size={16} color={INK} />
          </TouchableOpacity>
        </View>
      )}

      {editing ? (
        <View className="gap-3 pt-2">
          <Field label="Days before runout" hint="0 = the day stock runs out">
            <Input value={leadText} onChangeText={setLeadText} keyboardType="number-pad" />
          </Field>
          <Field label="Hour of day (24h)" hint="When the reminder fires">
            <Input value={hourText} onChangeText={setHourText} keyboardType="number-pad" />
          </Field>
          <View className="flex-row gap-2">
            <Button label="Save" onPress={save} className="flex-1" />
            <Button label="Cancel" variant="ghost" onPress={() => setEditing(false)} className="flex-1" />
          </View>
        </View>
      ) : (
        !enabled && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setEditing(true)}
            className="flex-row items-center gap-2"
            style={{ paddingVertical: 8 }}
          >
            <FontAwesome6 name="plus" size={14} color={ACCENT} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: ACCENT }}>Add reminder</Text>
          </TouchableOpacity>
        )
      )}
    </Card>
  );
}
