import { FontAwesome6 } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  deletePurchase as deletePurchaseQuery,
  getPurchase,
  insertPurchase,
  updatePurchase,
} from "../../lib/db/queries/purchases";
import {
  ANIMAL_LABELS,
  ANIMAL_ORDER,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  getAnimalPart,
  partsByAnimal,
  splitForPart,
  type AnimalPart,
  type PartCategory,
} from "../../lib/domain/animalParts";
import { getStockUp } from "../../lib/db/queries/stockUp";
import { recomputeStock } from "../../lib/domain/stock";
import { isPlanFeeding } from "../../lib/domain/stockUp";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { ensureNotificationPermission } from "../../lib/notifications/permissions";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Field, Input } from "../../lib/ui/Field";
import { SegmentedControl } from "../../lib/ui/SegmentedControl";
import colors from "../../lib/ui/colors";
import { scanPurchase } from "../../lib/ai/scanPurchase";

export default function PurchaseForm() {
  const { petId: petIdParam, purchaseId: purchaseIdParam, stockUpId: stockUpIdParam } =
    useLocalSearchParams<{
      petId?: string;
      purchaseId?: string;
      stockUpId?: string;
    }>();
  const stockUpId = stockUpIdParam ? Number(stockUpIdParam) : null;
  const activeId = useActivePetId();
  const qc = useQueryClient();

  const editingId = purchaseIdParam ? Number(purchaseIdParam) : null;
  const isEditing = editingId != null;

  const [unit, setUnit] = useState<"kg" | "g">("kg");
  const [text, setText] = useState("");
  const [partId, setPartId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadedPetId, setLoadedPetId] = useState<number | null>(null);
  const [loading, setLoading] = useState(isEditing);
  const [scanning, setScanning] = useState(false);
  /** The model's note when it wasn't sure — shown so a guess is never silently accepted. */
  const [scanHint, setScanHint] = useState<string | null>(null);

  // When editing, fetch the existing purchase and prefill the form.
  useEffect(() => {
    if (!isEditing || !editingId) return;
    let cancelled = false;
    (async () => {
      const p = await getPurchase(editingId);
      if (cancelled) return;
      if (!p) {
        Alert.alert("Purchase not found", "It may have already been deleted.");
        router.back();
        return;
      }
      const grams = p.grams;
      if (grams >= 1000 && grams % 1000 === 0) {
        setUnit("kg");
        setText(String(grams / 1000));
      } else if (grams >= 1000) {
        setUnit("kg");
        setText((grams / 1000).toFixed(2));
      } else {
        setUnit("g");
        setText(String(grams));
      }
      setPartId(p.animalPartId);
      setLoadedPetId(p.petId);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [editingId, isEditing]);

  const petId = isEditing
    ? loadedPetId
    : petIdParam
      ? Number(petIdParam)
      : activeId.data ?? null;

  const selectedPart = partId ? getAnimalPart(partId) ?? null : null;

  const grams = useMemo(() => {
    const amount = parseFloat(text.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    return Math.round(unit === "kg" ? amount * 1000 : amount);
  }, [text, unit]);

  const split = useMemo(() => splitForPart(partId, grams), [partId, grams]);

  const runScan = (source: "camera" | "library") => {
    setScanning(true);
    setScanHint(null);
    void (async () => {
      try {
        const outcome = await scanPurchase(source);
        if (!outcome.ok) {
          // A cancelled picker isn't a failure worth an alert.
          if (!("cancelled" in outcome)) Alert.alert("Couldn't scan that", outcome.message);
          return;
        }
        const { partId: scannedPart, grams: scannedGrams, confidence, note } = outcome.result;
        if (scannedPart) setPartId(scannedPart);
        if (scannedGrams != null) {
          // Whole kilos read better as kg; anything else stays in grams.
          if (scannedGrams >= 1000 && scannedGrams % 1000 === 0) {
            setUnit("kg");
            setText(String(scannedGrams / 1000));
          } else {
            setUnit("g");
            setText(String(scannedGrams));
          }
        }
        if (!scannedPart || confidence === "low") {
          setScanHint(note || "Not sure about this one — check the product below.");
        }
      } finally {
        setScanning(false);
      }
    })();
  };

  const offerScan = () => {
    Alert.alert("Scan a label", "Photograph the packaging, or pick an existing photo.", [
      { text: "Take photo", onPress: () => runScan("camera") },
      { text: "Choose from library", onPress: () => runScan("library") },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const submit = async () => {
    if (!petId) {
      Alert.alert("No active pet");
      return;
    }
    if (grams <= 0) {
      Alert.alert("Enter a positive amount");
      return;
    }
    if (!isEditing && stockUpId != null) {
      const plan = await getStockUp(stockUpId);
      if (plan && isPlanFeeding(plan.startedAt ?? null)) {
        Alert.alert(
          "Plan already started",
          "This stock-up has started feeding, so its purchases are locked.",
        );
        return;
      }
    }
    setSubmitting(true);
    try {
      const fields = {
        grams,
        animalPartId: partId,
        meatG: split?.muscleG ?? null,
        boneG: split?.boneG ?? null,
        organsG: split?.organsG ?? null,
        liverG: split?.liverG ?? null,
        vegG: split?.vegG ?? null,
        fruitsG: split?.fruitsG ?? null,
      };
      if (isEditing && editingId) {
        await updatePurchase(editingId, fields);
      } else {
        await insertPurchase({
          ...fields,
          petId,
          purchasedAt: new Date(),
          stockUpId: stockUpId ?? null,
        });
        await ensureNotificationPermission();
      }
      await recomputeStock(petId);
      // If this purchase is part of a plan, refresh its completion status.
      if (stockUpId) {
        const { recomputeStockUpStatus } = await import("../../lib/domain/recomputeStockUpStatus");
        const plan = await getStockUp(stockUpId);
        if (plan) await recomputeStockUpStatus(plan);
      }
      void qc.invalidateQueries();
      router.back();
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message ?? "Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = () => {
    if (!isEditing || !editingId || !petId) return;
    Alert.alert(
      "Delete this purchase?",
      "Removing it will recompute your stock and notification.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await deletePurchaseQuery(editingId);
              await recomputeStock(petId);
              void qc.invalidateQueries();
              router.back();
            } catch (e: any) {
              Alert.alert("Couldn't delete", e?.message ?? "Try again.");
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <>
        <Stack.Screen options={{ title: isEditing ? "Edit purchase" : "Log a purchase" }} />
        <View className="flex-1 items-center justify-center bg-bg">
          <Text className="text-sm text-muted">Loading…</Text>
        </View>
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: isEditing ? "Edit purchase" : "Log a purchase" }} />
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

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={offerScan}
            disabled={scanning}
            className="h-12 flex-row items-center justify-center gap-2 rounded-full border border-border bg-card"
          >
            {scanning ? (
              <ActivityIndicator color={colors.brand} />
            ) : (
              <>
                <FontAwesome6 name="camera" size={15} color={colors.brand} />
                <Text style={{ fontSize: 15, fontWeight: "600", color: colors.brand }}>
                  Scan a label
                </Text>
              </>
            )}
          </TouchableOpacity>

          {scanHint && (
            <Text style={{ fontSize: 12, color: colors.muted }}>{scanHint}</Text>
          )}

          <Field label="Product" hint="Used to estimate the dissection split.">
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setPickerOpen(true)}
              className="h-12 flex-row items-center justify-between rounded-2xl border border-border bg-card px-4"
            >
              <Text className={selectedPart ? "text-ink" : "text-muted"}>
                {selectedPart
                  ? `${selectedPart.label}${selectedPart.note ? " (" + selectedPart.note + ")" : ""}`
                  : "Pick a product…"}
              </Text>
              <Text className="text-muted">›</Text>
            </TouchableOpacity>
          </Field>

        </Card>

        {selectedPart && grams > 0 && split && (
          <Card className="gap-2">
            <Text className="text-sm font-semibold text-ink">Dissection split</Text>
            <View className="mt-1 gap-1">
              {split.muscleG > 0 && <SplitRow label="Muscle meat" grams={split.muscleG} color={colors.brand} />}
              {split.boneG > 0 && <SplitRow label="Bones" grams={split.boneG} color={colors.muted} />}
              {split.liverG > 0 && <SplitRow label="Liver" grams={split.liverG} color="#9a3412" />}
              {split.organsG > 0 && <SplitRow label="Other organs" grams={split.organsG} color={colors.warn} />}
              {split.vegG > 0 && <SplitRow label="Vegetables" grams={split.vegG} color={colors.good} />}
              {split.fruitsG > 0 && <SplitRow label="Fruits" grams={split.fruitsG} color="#ec4899" />}
            </View>
            <View className="mt-2 h-2 flex-row overflow-hidden rounded-full bg-border">
              {split.muscleG > 0 && (
                <View style={{ flex: split.muscleG, backgroundColor: colors.brand }} />
              )}
              {split.boneG > 0 && (
                <View style={{ flex: split.boneG, backgroundColor: colors.muted }} />
              )}
              {split.liverG > 0 && (
                <View style={{ flex: split.liverG, backgroundColor: "#9a3412" }} />
              )}
              {split.organsG > 0 && (
                <View style={{ flex: split.organsG, backgroundColor: colors.warn }} />
              )}
              {split.vegG > 0 && (
                <View style={{ flex: split.vegG, backgroundColor: colors.good }} />
              )}
              {split.fruitsG > 0 && (
                <View style={{ flex: split.fruitsG, backgroundColor: "#ec4899" }} />
              )}
            </View>
          </Card>
        )}

        <Text className="px-2 text-xs text-muted">
          We'll recompute when stock runs out and schedule a reminder a few days before.
        </Text>

        <Button
          label={isEditing ? "Save changes" : "Save purchase"}
          onPress={submit}
          loading={submitting}
          disabled={deleting}
        />
        {isEditing && (
          <Button
            label="Delete purchase"
            variant="danger"
            onPress={confirmDelete}
            loading={deleting}
            disabled={submitting}
          />
        )}
      </ScrollView>

      <PartPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(p) => {
          setPartId(p.id);
          setPickerOpen(false);
        }}
        selectedId={partId}
      />
    </KeyboardAvoidingView>
  );
}

function SplitRow({ label, grams, color }: { label: string; grams: number; color: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-2">
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
        <Text className="text-sm text-ink">{label}</Text>
      </View>
      <Text className="text-sm font-semibold text-ink">{grams} g</Text>
    </View>
  );
}

function PartPicker({
  open,
  onClose,
  onPick,
  selectedId,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (p: AnimalPart) => void;
  selectedId: string | null;
}) {
  const grouped = useMemo(() => partsByAnimal(), []);

  const selectedAnimal = selectedId
    ? grouped[
        (Object.keys(grouped) as (keyof typeof grouped)[]).find((a) =>
          grouped[a].some((p) => p.id === selectedId),
        ) ?? "chicken"
      ][0]?.animal
    : null;

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => ({
    chicken: false,
    turkey: false,
    duck: false,
    goose: false,
    rabbit: false,
    lamb: false,
    pork: false,
    beef: false,
    ...(selectedAnimal ? { [selectedAnimal]: true } : {}),
  }));

  const toggle = (a: string) =>
    setExpanded((s) => ({ ...s, [a]: !s[a] }));

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-bg">
        <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
          <Text className="text-base font-semibold text-ink">Product</Text>
          <TouchableOpacity onPress={onClose} activeOpacity={0.7}>
            <Text className="text-brand font-semibold">Close</Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
          {ANIMAL_ORDER.map((animal) => {
            const parts = grouped[animal];
            if (!parts.length) return null;
            const isOpen = !!expanded[animal];
            const byCategory = new Map<PartCategory, AnimalPart[]>();
            for (const p of parts) {
              const arr = byCategory.get(p.category) ?? [];
              arr.push(p);
              byCategory.set(p.category, arr);
            }
            return (
              <View key={animal} className="overflow-hidden rounded-2xl border border-border bg-card">
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => toggle(animal)}
                  className="flex-row items-center justify-between px-4 py-3"
                >
                  <Text className="text-base font-semibold text-ink">
                    {ANIMAL_LABELS[animal]}
                  </Text>
                  <Text className="text-lg text-muted" style={{ transform: [{ rotate: isOpen ? "90deg" : "0deg" }] }}>
                    ›
                  </Text>
                </TouchableOpacity>
                {isOpen && (
                  <View className="border-t border-border bg-bg px-3 pb-3 pt-2 gap-3">
                    {CATEGORY_ORDER.map((cat) => {
                      const list = byCategory.get(cat);
                      if (!list?.length) return null;
                      return (
                        <View key={cat} className="gap-1">
                          <Text className="px-1 text-[11px] uppercase tracking-wider text-muted">
                            {CATEGORY_LABELS[cat]}
                          </Text>
                          <View className="overflow-hidden rounded-xl border border-border bg-card">
                            {list.map((p, idx) => {
                              const selected = p.id === selectedId;
                              return (
                                <Pressable
                                  key={p.id}
                                  onPress={() => onPick(p)}
                                  android_ripple={{ color: colors.brandSoft }}
                                  style={({ pressed }) => ({
                                    backgroundColor: selected ? colors.brandSoft : pressed ? "#fff1dc" : "transparent",
                                  })}
                                >
                                  <View
                                    className={
                                      "px-4 py-3 " + (idx > 0 ? "border-t border-border" : "")
                                    }
                                  >
                                    <Text className="text-sm text-ink">{p.label}</Text>
                                    {p.note ? (
                                      <Text className="text-xs text-muted">{p.note}</Text>
                                    ) : null}
                                  </View>
                                </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}
