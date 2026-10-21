import { FontAwesome6 } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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
  getAnimalPart,
  splitForPart,
} from "../../lib/domain/animalParts";
import { isAllergen, parseAllergens } from "../../lib/domain/allergies";
import { PartPicker } from "../../lib/ui/PartPicker";
import { listAllergies } from "../../lib/db/queries/pets";
import { getStockUp, listStockUps } from "../../lib/db/queries/stockUp";
import { recomputeStock } from "../../lib/domain/stock";
import { activePlan, isPlanArchived } from "../../lib/domain/stockUp";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { ensureNotificationPermission } from "../../lib/notifications/permissions";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Field, Input } from "../../lib/ui/Field";
import { SegmentedControl } from "../../lib/ui/SegmentedControl";
import colors from "../../lib/ui/colors";
import { useTranslation } from "react-i18next";
import { rowLabels } from "../../lib/i18n/labels";
import { partText } from "../../lib/i18n/catalogue";
import { scanLabel, scanSupported, type ScanResult } from "../../lib/ai/onDeviceScan";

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
  /** Why a scan wasn't sure — shown so a guess is never silently accepted. */
  const [scanHint, setScanHint] = useState<string | null>(null);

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

  const applyResult = (result: ScanResult) => {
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
      setScanHint(t(`scan.reason.${result.reason ?? "unrecognised"}`));
    } else {
      setScanHint(null);
    }
  };

  const runScan = (source: "camera" | "library") => {
    setScanning(true);
    setScanHint(null);
    void (async () => {
      try {
        const outcome = await scanLabel(source);
        if (outcome.ok) return applyResult(outcome.result);
        // A cancelled picker isn't a failure worth an alert.
        if (!("cancelled" in outcome)) Alert.alert(t("scan.failedTitle"), outcome.message);
      } finally {
        setScanning(false);
      }
    })();
  };

  const offerScan = () => {
    Alert.alert(t("scan.title"), t("scan.prompt"), [
      { text: t("photo.takePhoto"), onPress: () => runScan("camera") },
      { text: t("photo.chooseFromLibrary"), onPress: () => runScan("library") },
      { text: t("common.cancel"), style: "cancel" },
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
    // A purchase that belongs to no plan counts towards nothing and shows up
    // nowhere, so one logged without a plan joins the pet's current plan.
    let planId = stockUpId;
    if (!isEditing) {
      if (planId != null) {
        const plan = await getStockUp(planId);
        if (plan && isPlanArchived(plan)) {
          Alert.alert(t("purchase.planClosedTitle"), t("purchase.planClosedBody"));
          return;
        }
      } else {
        planId = activePlan(await listStockUps(petId))?.id ?? null;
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
          stockUpId: planId ?? null,
        });
        await ensureNotificationPermission();
      }
      await recomputeStock(petId);
      // If this purchase is part of a plan, refresh its completion status.
      if (planId) {
        const { recomputeStockUpStatus } = await import("../../lib/domain/recomputeStockUpStatus");
        const plan = await getStockUp(planId);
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
          <Text className="text-sm text-muted">{t("common.loading")}</Text>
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

          {/* Only where the OS can read text on-device; elsewhere manual entry is the whole form. */}
          {scanSupported && (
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
                      {t("scan.button")}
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
          {t("purchase.recomputeHint")}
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
