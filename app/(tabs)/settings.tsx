import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, ScrollView, Text, View } from "react-native";

import { listActivePets } from "../../lib/db/queries/pets";
import { getSettings, updateSettings } from "../../lib/db/queries/settings";
import { recomputeAllPets } from "../../lib/domain/stock";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Field, Input } from "../../lib/ui/Field";
import { SegmentedControl } from "../../lib/ui/SegmentedControl";

export default function Settings() {
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ["settings"], queryFn: getSettings });

  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [leadText, setLeadText] = useState("3");
  const [hourText, setHourText] = useState("9");

  useEffect(() => {
    if (!settings.data) return;
    setUnit(settings.data.weightUnitDefault);
    setLeadText(String(settings.data.notifLeadDays));
    setHourText(String(settings.data.notifHour));
  }, [settings.data]);

  const save = async () => {
    const lead = parseInt(leadText, 10);
    const hour = parseInt(hourText, 10);
    if (!Number.isFinite(lead) || lead < 0 || lead > 14) {
      Alert.alert("Lead days must be 0–14");
      return;
    }
    if (!Number.isFinite(hour) || hour < 0 || hour > 23) {
      Alert.alert("Hour must be 0–23");
      return;
    }
    await updateSettings({ weightUnitDefault: unit, notifLeadDays: lead, notifHour: hour });
    const pets = await listActivePets();
    if (pets.length) await recomputeAllPets(pets.map((p) => p.id));
    void qc.invalidateQueries();
    Alert.alert("Saved");
  };

  return (
    <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
      <Card className="gap-3">
        <Text className="text-sm font-semibold text-ink">Default weight unit</Text>
        <SegmentedControl
          value={unit}
          onChange={setUnit}
          options={[
            { label: "Kilograms", value: "kg" },
            { label: "Pounds", value: "lb" },
          ]}
        />
      </Card>

      <Card className="gap-3">
        <Text className="text-sm font-semibold text-ink">Stock-low reminder</Text>
        <Field label="Days before runout" hint="0 = the day stock runs out">
          <Input value={leadText} onChangeText={setLeadText} keyboardType="number-pad" />
        </Field>
        <Field label="Hour of day (24h)" hint="When the reminder fires">
          <Input value={hourText} onChangeText={setHourText} keyboardType="number-pad" />
        </Field>
      </Card>

      <Button label="Save settings" onPress={save} />

      <View className="mt-6 items-center">
        <Text className="text-xs text-muted">BARF v0.1 · all data stored on this device</Text>
      </View>
    </ScrollView>
  );
}
