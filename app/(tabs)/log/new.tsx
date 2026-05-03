import { router } from "expo-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";

import { insertHealthLog } from "../../../lib/db/queries/logs";
import { useActivePetId } from "../../../lib/hooks/useActivePet";
import { Button } from "../../../lib/ui/Button";
import { Card } from "../../../lib/ui/Card";
import { Field, Input } from "../../../lib/ui/Field";
import { SegmentedControl } from "../../../lib/ui/SegmentedControl";

export default function NewHealthLog() {
  const activeId = useActivePetId();
  const qc = useQueryClient();
  const [bristol, setBristol] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | null>(null);
  const [vomitCount, setVomitCount] = useState(0);
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [note, setNote] = useState("");

  const submit = async () => {
    if (!activeId.data) {
      Alert.alert("No active pet");
      return;
    }
    await insertHealthLog({
      petId: activeId.data,
      loggedAt: new Date(),
      bristol,
      vomitCount,
      energy,
      note: note.trim() || null,
    });
    void qc.invalidateQueries({ queryKey: ["health-logs", activeId.data] });
    void qc.invalidateQueries({ queryKey: ["bristol-7d", activeId.data] });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">Bristol stool scale</Text>
          <Text className="text-xs text-muted">1 = hard pellets · 4 = ideal · 7 = liquid</Text>
          <View className="flex-row gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => {
              const active = bristol === n;
              return (
                <View
                  key={n}
                  className={`flex-1 rounded-xl items-center py-3 border ${active ? "bg-brand border-brand" : "bg-card border-border"}`}
                  onTouchEnd={() => setBristol(n as typeof bristol)}
                >
                  <Text className={`font-semibold ${active ? "text-brand-fg" : "text-ink"}`}>{n}</Text>
                </View>
              );
            })}
          </View>
        </Card>

        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">Vomit incidents</Text>
          <SegmentedControl
            value={vomitCount}
            onChange={(v) => setVomitCount(v)}
            options={[
              { label: "0", value: 0 },
              { label: "1", value: 1 },
              { label: "2", value: 2 },
              { label: "3+", value: 3 },
            ]}
          />
        </Card>

        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">Energy level</Text>
          <SegmentedControl
            value={(energy ?? 0) as number}
            onChange={(v) => setEnergy(v === 0 ? null : (v as 1 | 2 | 3 | 4 | 5))}
            options={[
              { label: "—", value: 0 },
              { label: "1", value: 1 },
              { label: "2", value: 2 },
              { label: "3", value: 3 },
              { label: "4", value: 4 },
              { label: "5", value: 5 },
            ]}
          />
        </Card>

        <Card>
          <Field label="Notes" hint="Anything worth remembering">
            <Input
              value={note}
              onChangeText={setNote}
              placeholder="e.g. softer stool after switching protein"
              multiline
              style={{ height: 96, textAlignVertical: "top", paddingTop: 12 }}
            />
          </Field>
        </Card>

        <Button label="Save entry" onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
