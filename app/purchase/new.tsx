import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";

import { insertPurchase } from "../../lib/db/queries/purchases";
import { recomputeStock } from "../../lib/domain/stock";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { ensureNotificationPermission } from "../../lib/notifications/permissions";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Field, Input } from "../../lib/ui/Field";
import { SegmentedControl } from "../../lib/ui/SegmentedControl";

export default function NewPurchase() {
  const { petId: petIdParam } = useLocalSearchParams<{ petId?: string }>();
  const activeId = useActivePetId();
  const qc = useQueryClient();

  const petId = petIdParam ? Number(petIdParam) : activeId.data ?? null;

  const [unit, setUnit] = useState<"kg" | "g">("kg");
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (petIdParam == null && activeId.data == null) return;
  }, [petIdParam, activeId.data]);

  const submit = async () => {
    if (!petId) {
      Alert.alert("No active pet");
      return;
    }
    const amount = parseFloat(text.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert("Enter a positive amount");
      return;
    }
    const grams = Math.round(unit === "kg" ? amount * 1000 : amount);

    setSubmitting(true);
    try {
      await insertPurchase({
        petId,
        purchasedAt: new Date(),
        grams,
        sourceNote: note.trim() || null,
      });
      // Ask for permission now (deferred until first purchase, per the plan).
      await ensureNotificationPermission();
      await recomputeStock(petId);
      void qc.invalidateQueries();
      router.back();
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message ?? "Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card className="gap-3">
          <Field label="Amount you actually bought">
            <View className="flex-row gap-2">
              <Input
                value={text}
                onChangeText={setText}
                inputMode="decimal"
                keyboardType="decimal-pad"
                placeholder="0.0"
                className="flex-1"
                autoFocus
              />
              <View className="w-28">
                <SegmentedControl
                  value={unit}
                  onChange={setUnit}
                  options={[
                    { label: "kg", value: "kg" },
                    { label: "g", value: "g" },
                  ]}
                />
              </View>
            </View>
          </Field>
          <Field label="Source note" hint="Optional — supplier, batch, etc.">
            <Input value={note} onChangeText={setNote} placeholder="e.g. Butcher's haul" />
          </Field>
        </Card>

        <Text className="px-2 text-xs text-muted">
          We'll recompute when stock runs out and schedule a reminder a few days before.
        </Text>

        <Button label="Save purchase" onPress={submit} loading={submitting} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
