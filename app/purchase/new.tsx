import { FontAwesome6 } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
  ANIMAL_ORDER,
  CATEGORY_ORDER,
  getAnimalPart,
  partsByAnimal,
  splitForPart,
  type Animal,
  type AnimalPart,
  type PartCategory,
} from "../../lib/domain/animalParts";
import { isAllergen, parseAllergens } from "../../lib/domain/allergies";
import { listAllergies } from "../../lib/db/queries/pets";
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
import { useTranslation } from "react-i18next";
import { rowLabels, animalLabels, categoryLabels } from "../../lib/i18n/labels";
import { partText } from "../../lib/i18n/catalogue";
import { captureAndEncode, isCompareMode, scanPurchase } from "../../lib/ai/scanPurchase";
import { compareMethods, METHOD_COST, METHOD_LABEL, type MethodOutcome } from "../../lib/ai/compare";
import { markScanChosen } from "../../lib/db/queries/scanEvents";
import { SCAN_ENABLED } from "../../lib/ai/featureFlag";

export default function PurchaseForm() {
  const { t, i18n } = useTranslation();
  const rows = rowLabels(t);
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
  /** Non-empty while the comparison sheet is showing one result per method. */
  const [comparison, setComparison] = useState<MethodOutcome[] | null>(null);

  // When editing, fetch the existing purchase and prefill the form.
  useEffect(() => {
    if (!isEditing || !editingId) return;
    let cancelled = false;
    (async () => {
      const p = await getPurchase(editingId);
      if (cancelled) return;
      if (!p) {
        Alert.alert(t("purchase.notFoundTitle"), t("purchase.notFoundBody"));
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
    // t is deliberately not a dependency: this effect loads the purchase once,
    // and re-running it on a language change would refetch and clobber edits.
    // The alert reads the current translation at the moment it fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId, isEditing]);

  const petId = isEditing
    ? loadedPetId
    : petIdParam
      ? Number(petIdParam)
      : activeId.data ?? null;

  const selectedPart = partId ? getAnimalPart(partId) ?? null : null;

  const storedAllergies = useQuery({
    queryKey: ["allergies", petId],
    queryFn: () => listAllergies(petId!),
    enabled: petId != null,
  });
  const allergens = parseAllergens((storedAllergies.data ?? []).map((r) => r.ingredient));

  const grams = useMemo(() => {
    const amount = parseFloat(text.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    return Math.round(unit === "kg" ? amount * 1000 : amount);
  }, [text, unit]);

  const split = useMemo(() => splitForPart(partId, grams), [partId, grams]);

  const applyResult = (result: { partId: string | null; grams: number | null; confidence: "high" | "low"; note: string }) => {
    if (result.partId) setPartId(result.partId);
    if (result.grams != null) {
      // Whole kilos read better as kg; anything else stays in grams.
      if (result.grams >= 1000 && result.grams % 1000 === 0) {
        setUnit("kg");
        setText(String(result.grams / 1000));
      } else {
        setUnit("g");
        setText(String(result.grams));
      }
    }
    if (!result.partId || result.confidence === "low") {
      setScanHint(result.note || "Not sure about this one — check the product below.");
    } else {
      setScanHint(null);
    }
  };

  const runScan = (source: "camera" | "library") => {
    setScanning(true);
    setScanHint(null);
    void (async () => {
      try {
        if (await isCompareMode()) {
          const image = await captureAndEncode(source);
          if (!image) return;
          const outcomes = await compareMethods(image);
          if (outcomes.length === 0) {
            Alert.alert("Nothing to compare", "Add a key under Profile → Photo logging first.");
            return;
          }
          setComparison(outcomes);
          return;
        }

        const outcome = await scanPurchase(source);
        if (!outcome.ok) {
          // A cancelled picker isn't a failure worth an alert.
          if (!("cancelled" in outcome)) Alert.alert("Couldn't scan that", outcome.message);
          return;
        }
        applyResult(outcome.result);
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
      Alert.alert(t("purchase.noActivePet"));
      return;
    }
    if (grams <= 0) {
      Alert.alert(t("purchase.positiveAmount"));
      return;
    }
    if (!isEditing && stockUpId != null) {
      const plan = await getStockUp(stockUpId);
      if (plan && isPlanFeeding(plan.startedAt ?? null)) {
        Alert.alert(
          t("purchase.planStartedTitle"),
          t("purchase.planStartedBody"),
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
      Alert.alert(t("purchase.saveFailed"), e?.message ?? t("common.tryAgain"));
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = () => {
    if (!isEditing || !editingId || !petId) return;
    Alert.alert(
      t("purchase.deleteTitle"),
      t("purchase.deleteBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await deletePurchaseQuery(editingId);
              await recomputeStock(petId);
              void qc.invalidateQueries();
              router.back();
            } catch (e: any) {
              Alert.alert(t("purchase.deleteFailed"), e?.message ?? t("common.tryAgain"));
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
        <Stack.Screen options={{ title: isEditing ? t("purchase.titleEdit") : t("purchase.titleNew") }} />
        <View className="flex-1 items-center justify-center bg-bg">
          <Text className="text-sm text-muted">Loading…</Text>
        </View>
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title: isEditing ? t("purchase.titleEdit") : t("purchase.titleNew") }} />
      <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <Card className="gap-3">
          <Field label={t("purchase.amountBought")}>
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

          {SCAN_ENABLED && (
            <>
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
            </>
          )}

          <Field label={t("purchase.product")} hint={t("purchase.productHint")}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setPickerOpen(true)}
              className="h-12 flex-row items-center justify-between rounded-2xl border border-border bg-card px-4"
            >
              <Text className={selectedPart ? "text-ink" : "text-muted"}>
                {selectedPart
                  ? `${partText(selectedPart, i18n.language).label}${
                      partText(selectedPart, i18n.language).note
                        ? " (" + partText(selectedPart, i18n.language).note + ")"
                        : ""
                    }`
                  : t("purchase.pickProduct")}
              </Text>
              <Text className="text-muted">›</Text>
            </TouchableOpacity>
          </Field>

        </Card>

        {selectedPart && grams > 0 && split && (
          <Card className="gap-2">
            <Text className="text-sm font-semibold text-ink">{t("purchase.dissectionSplit")}</Text>
            <View className="mt-1 gap-1">
              {split.muscleG > 0 && <SplitRow label={rows.muscleG} grams={split.muscleG} color={colors.brand} />}
              {split.boneG > 0 && <SplitRow label={rows.boneG} grams={split.boneG} color={colors.muted} />}
              {split.liverG > 0 && <SplitRow label={rows.liverG} grams={split.liverG} color="#9a3412" />}
              {split.organsG > 0 && <SplitRow label={rows.organsG} grams={split.organsG} color={colors.warn} />}
              {split.vegG > 0 && <SplitRow label={rows.vegG} grams={split.vegG} color={colors.good} />}
              {split.fruitsG > 0 && <SplitRow label={rows.fruitsG} grams={split.fruitsG} color="#ec4899" />}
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
          label={isEditing ? t("purchase.saveEdit") : t("purchase.saveNew")}
          onPress={submit}
          loading={submitting}
          disabled={deleting}
        />
        {isEditing && (
          <Button
            label={t("purchase.deleteAction")}
            variant="danger"
            onPress={confirmDelete}
            loading={deleting}
            disabled={submitting}
          />
        )}
      </ScrollView>

      <Modal visible={comparison != null} animationType="slide" transparent>
        <Pressable
          onPress={() => setComparison(null)}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              marginTop: "auto",
              backgroundColor: colors.bg,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 20,
              paddingBottom: 34,
              gap: 12,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.ink }}>
              Which reading is right?
            </Text>
            <Text style={{ fontSize: 12, color: colors.muted }}>
              Same photo, every method. Tap the one to use — your choice is recorded, so the
              methods can be compared over time.
            </Text>

            {(comparison ?? []).map((outcome) => {
              const part =
                outcome.ok && outcome.result.partId ? getAnimalPart(outcome.result.partId) : null;
              return (
                <TouchableOpacity
                  key={outcome.method}
                  activeOpacity={0.8}
                  disabled={!outcome.ok}
                  onPress={() => {
                    if (!outcome.ok) return;
                    applyResult(outcome.result);
                    if (outcome.eventId != null) void markScanChosen(outcome.eventId);
                    setComparison(null);
                  }}
                >
                  <Card className="gap-1">
                    <View className="flex-row items-center justify-between">
                      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.ink }}>
                        {METHOD_LABEL[outcome.method]}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.muted }}>
                        {METHOD_COST[outcome.method]} · {(outcome.durationMs / 1000).toFixed(1)}s
                      </Text>
                    </View>
                    {outcome.ok ? (
                      <>
                        <Text style={{ fontSize: 15, color: colors.ink }}>
                          {part ? part.label : "No product matched"}
                          {outcome.result.grams != null
                            ? ` · ${outcome.result.grams} g`
                            : " · no weight"}
                        </Text>
                        {outcome.result.confidence === "low" && (
                          <Text style={{ fontSize: 11, color: colors.warn }}>
                            {outcome.result.note || "Low confidence"}
                          </Text>
                        )}
                      </>
                    ) : (
                      <Text style={{ fontSize: 12, color: colors.danger }}>{outcome.message}</Text>
                    )}
                  </Card>
                </TouchableOpacity>
              );
            })}

            <Button label="None of these" variant="ghost" onPress={() => setComparison(null)} />
          </Pressable>
        </Pressable>
      </Modal>

      <PartPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(p) => {
          const choose = () => {
            setPartId(p.id);
            setPickerOpen(false);
          };
          // Flag rather than forbid: a mild intolerance can mean small amounts
          // are fine, and silently hiding products makes the list look broken.
          if (!isAllergen(p, allergens)) return choose();
          Alert.alert(
            t("allergy.confirmTitle"),
            t("allergy.confirmBody", { product: partText(p, i18n.language).label }),
            [
              { text: t("common.cancel"), style: "cancel" },
              { text: t("allergy.logAnyway"), style: "destructive", onPress: choose },
            ],
          );
        }}
        selectedId={partId}
        allergens={allergens}
      />
    </KeyboardAvoidingView>
  );
}

function AllergyTag({ label }: { label: string }) {
  return (
    <View
      style={{
        borderRadius: 999,
        backgroundColor: colors.dangerBg,
        paddingHorizontal: 8,
        paddingVertical: 2,
      }}
    >
      <Text style={{ fontSize: 11, fontWeight: "700", color: colors.danger }}>{label}</Text>
    </View>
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
  allergens,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (p: AnimalPart) => void;
  selectedId: string | null;
  allergens: Animal[];
}) {
  const { t, i18n } = useTranslation();
  const animals = animalLabels(t);
  const categories = categoryLabels(t);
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
          <Text className="text-base font-semibold text-ink">{t("purchase.product")}</Text>
          <TouchableOpacity onPress={onClose} activeOpacity={0.7}>
            <Text className="text-brand font-semibold">{t("purchase.close")}</Text>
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
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text className="text-base font-semibold text-ink">{animals[animal]}</Text>
                    {allergens.includes(animal) && <AllergyTag label={t("allergy.flag")} />}
                  </View>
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
                            {categories[cat]}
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
                                    <View
                                      style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: 8,
                                      }}
                                    >
                                      <Text className="text-sm text-ink" style={{ flex: 1 }}>
                                        {partText(p, i18n.language).label}
                                      </Text>
                                      {isAllergen(p, allergens) && (
                                        <AllergyTag label={t("allergy.flag")} />
                                      )}
                                    </View>
                                    {partText(p, i18n.language).note ? (
                                      <Text className="text-xs text-muted">
                                        {partText(p, i18n.language).note}
                                      </Text>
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
