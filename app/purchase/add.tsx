import { FontAwesome6 } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { pickFromLibrary, scanImage, scanSupported } from "../../lib/ai/onDeviceScan";
import { insertPurchase } from "../../lib/db/queries/purchases";
import { listAllergies } from "../../lib/db/queries/pets";
import { getStockUp, listStockUps, purchaseTotalsForStockUp } from "../../lib/db/queries/stockUp";
import { isAllergen, parseAllergens } from "../../lib/domain/allergies";
import { getAnimalPart, splitForPart } from "../../lib/domain/animalParts";
import { recomputeStock } from "../../lib/domain/stock";
import { activePlan, isPlanArchived, ROW_COLOR } from "../../lib/domain/stockUp";
import {
  draftFromScan,
  draftGrams,
  emptyDraft,
  isBlank,
  previewTargets,
  statusOf,
  type RowPreview,
  type ScanDraft,
} from "../../lib/domain/scanDrafts";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { ensureNotificationPermission } from "../../lib/notifications/permissions";
import { partText } from "../../lib/i18n/catalogue";
import { rowLabels } from "../../lib/i18n/labels";
import { formatKg } from "../../lib/i18n/numbers";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Input } from "../../lib/ui/Field";
import { AllergyTag, PartPicker } from "../../lib/ui/PartPicker";
import colors from "../../lib/ui/colors";
import { useTranslation } from "react-i18next";

/**
 * Adding purchases: camera on top, the shopping underneath.
 *
 * Shopping is several labels in a row, so the camera stays on screen and the
 * shutter is always under your thumb — no modal to dismiss and re-open per
 * item. Each shot drops into the strip and becomes a row below, and nothing
 * is written until the list is right, so a misread costs an edit.
 */
export default function AddPurchases() {
  const { t, i18n } = useTranslation();
  const rows = rowLabels(t);
  const qc = useQueryClient();
  const { petId: petIdParam, stockUpId: stockUpIdParam } = useLocalSearchParams<{
    petId?: string;
    stockUpId?: string;
  }>();
  const stockUpId = stockUpIdParam ? Number(stockUpIdParam) : null;
  const activeId = useActivePetId();
  const petId = petIdParam ? Number(petIdParam) : (activeId.data ?? null);

  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView | null>(null);
  // The list opens with a row ready to fill in, and keeps one at the end: the
  // product is a picker and the weight a field, so a purchase can be entered
  // without the camera and a mis-scanned one corrected in place.
  const [drafts, setDrafts] = useState<ScanDraft[]>(() => [emptyDraft()]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);

  // Which plan this trip fills: the one passed in, else the pet's current one.
  const plan = useQuery({
    queryKey: ["add-plan", petId, stockUpId],
    queryFn: async () => {
      if (stockUpId != null) return getStockUp(stockUpId);
      return activePlan(await listStockUps(petId!));
    },
    enabled: petId != null,
  });
  const planTotals = useQuery({
    queryKey: ["stock-up-totals", plan.data?.id],
    queryFn: () => purchaseTotalsForStockUp(plan.data!.id),
    enabled: plan.data != null,
  });

  const storedAllergies = useQuery({
    queryKey: ["allergies", petId],
    queryFn: () => listAllergies(petId!),
    enabled: petId != null,
  });
  const allergens = parseAllergens((storedAllergies.data ?? []).map((r) => r.ingredient));
  const status = statusOf(drafts);

  /** Fills the waiting row, then opens another under it. */
  const addFromPhoto = async (uri: string) => {
    const outcome = await scanImage(uri);
    const scanned = outcome.ok
      ? draftFromScan(outcome.result, i18n.language)
      : { ...emptyDraft(), confidence: "low" as const, reason: "no_text" as const };
    setDrafts((d) => {
      const last = d[d.length - 1];
      const filled = last && isBlank(last) ? [...d.slice(0, -1), scanned] : [...d, scanned];
      return withTrailingBlank(filled);
    });
  };

  const shoot = async () => {
    if (busy || !camera.current) return;
    setBusy(true);
    try {
      const shot = await camera.current.takePictureAsync({ quality: 1, skipProcessing: true });
      if (shot?.uri) await addFromPhoto(shot.uri);
    } catch {
      Alert.alert(t("scan.failedTitle"), t("scan.failed"));
    } finally {
      setBusy(false);
    }
  };

  const fromLibrary = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const uris = await pickFromLibrary();
      for (const uri of uris) await addFromPhoto(uri);
    } finally {
      setBusy(false);
    }
  };

  const patch = (key: string, change: Partial<ScanDraft>) =>
    setDrafts((d) =>
      withTrailingBlank(d.map((row) => (row.key === key ? { ...row, ...change } : row))),
    );

  const remove = (key: string) =>
    setDrafts((d) => withTrailingBlank(d.filter((row) => row.key !== key)));

  const leave = () => {
    if (drafts.every(isBlank)) {
      router.back();
      return;
    }
    Alert.alert(t("scanBatch.discardTitle"), t("scanBatch.discardBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("scanBatch.discard"), style: "destructive", onPress: () => router.back() },
    ]);
  };

  const saveAll = async () => {
    if (!petId) {
      Alert.alert(t("purchase.noActivePet"));
      return;
    }
    if (!status.ready.length) return;

    setSaving(true);
    try {
      // Same rule as the single form: a purchase with no plan counts towards
      // nothing, so it joins the pet's current plan unless one was passed in.
      let planId = stockUpId;
      if (planId != null) {
        const plan = await getStockUp(planId);
        if (plan && isPlanArchived(plan)) {
          Alert.alert(t("purchase.planClosedTitle"), t("purchase.planClosedBody"));
          return;
        }
      } else {
        planId = activePlan(await listStockUps(petId))?.id ?? null;
      }

      const now = new Date();
      for (const draft of status.ready) {
        const grams = draftGrams(draft)!;
        const split = splitForPart(draft.partId, grams);
        await insertPurchase({
          petId,
          purchasedAt: now,
          grams,
          animalPartId: draft.partId,
          meatG: split?.muscleG ?? null,
          boneG: split?.boneG ?? null,
          organsG: split?.organsG ?? null,
          liverG: split?.liverG ?? null,
          vegG: split?.vegG ?? null,
          fruitsG: split?.fruitsG ?? null,
          stockUpId: planId ?? null,
        });
      }
      await ensureNotificationPermission();
      await recomputeStock(petId);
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
      setSaving(false);
    }
  };

  const cameraReady = scanSupported && permission?.granted;
  const preview =
    plan.data && planTotals.data
      ? previewTargets(drafts, planTotals.data, {
          muscleG: plan.data.targetMuscleG,
          boneG: plan.data.targetBoneG,
          organsG: plan.data.targetOrgansG,
          liverG: plan.data.targetLiverG,
          vegG: plan.data.targetVegG,
          fruitsG: plan.data.targetFruitsG,
        })
      : null;
  const canSave = status.ready.length > 0 && !saving && status.missingWeight.length === 0;

  return (
    <>
      <Stack.Screen
        options={{
          title: t("addPurchases.title"),
          headerLeft: () => (
            <TouchableOpacity onPress={leave} activeOpacity={0.7} hitSlop={8}>
              <Text style={{ fontSize: 16, color: colors.muted }}>{t("common.cancel")}</Text>
            </TouchableOpacity>
          ),
          // Saving ends the whole trip, so it sits where a modal's commit
          // belongs rather than below a list that keeps growing.
          headerRight: () => (
            <TouchableOpacity
              onPress={() => void saveAll()}
              activeOpacity={0.7}
              hitSlop={8}
              disabled={!canSave}
            >
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: canSave ? colors.brand : colors.border,
                }}
              >
                {status.ready.length
                  ? t("addPurchases.saveCount", { count: status.ready.length })
                  : t("common.save")}
              </Text>
            </TouchableOpacity>
          ),
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: colors.bg }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* ── Viewfinder ─────────────────────────────────────────────── */}
        <View style={{ height: 260, backgroundColor: "#000" }}>
          {cameraReady ? (
            <CameraView ref={camera} style={{ flex: 1 }} facing="back" />
          ) : (
            <View className="flex-1 items-center justify-center px-8" style={{ gap: 12 }}>
              <Text style={{ color: "#fff", textAlign: "center", fontSize: 13 }}>
                {scanSupported ? t("addPurchases.cameraOff") : t("scan.unsupported")}
              </Text>
              {scanSupported && (
                <Button
                  label={permission?.canAskAgain === false ? t("addPurchases.openSettings") : t("addPurchases.allowCamera")}
                  variant="secondary"
                  onPress={() => {
                    if (permission?.canAskAgain === false) void Linking.openSettings();
                    else void requestPermission();
                  }}
                />
              )}
            </View>
          )}

          {/* Shutter, with the library one thumb away rather than behind a question. */}
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 12,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 28,
            }}
          >
            <TouchableOpacity
              accessibilityLabel={t("addPurchases.fromLibrary")}
              onPress={() => void fromLibrary()}
              hitSlop={10}
              style={roundButton}
            >
              <FontAwesome6 name="images" size={18} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityLabel={t("addPurchases.shutter")}
              onPress={() => void shoot()}
              disabled={!cameraReady || busy}
              style={{
                width: 64,
                height: 64,
                borderRadius: 999,
                borderWidth: 4,
                borderColor: "#fff",
                backgroundColor: cameraReady && !busy ? colors.brand : "#6b6b6b",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {busy ? <ActivityIndicator color="#fff" /> : <FontAwesome6 name="camera" size={20} color="#fff" />}
            </TouchableOpacity>

          </View>
        </View>

        {/* ── What will be saved ─────────────────────────────────────── */}
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {preview && (
            <Card className="gap-2">
              <Text className="text-xs uppercase tracking-wider text-muted">
                {t("addPurchases.planFill")}
              </Text>
              {preview.map((row) => (
                <TargetBar
                  key={row.key}
                  label={rows[row.key]}
                  color={ROW_COLOR[row.key]}
                  row={row}
                />
              ))}
            </Card>
          )}

          <Text className="text-xs text-muted">
            {status.ready.length
              ? `${t("scanBatch.count", { count: status.ready.length })} · ${t("scanBatch.total", { kg: formatKg(status.totalGrams) })}`
              : t("addPurchases.empty")}
          </Text>

          {drafts.map((draft) => {
            const part = draft.partId ? getAnimalPart(draft.partId) : null;
            const text = part ? partText(part, i18n.language) : null;
            const blank = isBlank(draft);
            const noWeight = !blank && draftGrams(draft) == null;
            return (
              <Card key={draft.key} className="gap-2">
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  {/* The product reads as a control, not a label: a wrong scan is
                      corrected here, so it has to look like it can be. */}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setPicking(draft.key)}
                    accessibilityRole="button"
                    accessibilityLabel={text ? text.label : t("scanBatch.pickProduct")}
                    style={{
                      flex: 1,
                      height: 48,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 6,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: 16,
                      backgroundColor: colors.card,
                      paddingHorizontal: 12,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 15,
                          fontWeight: "600",
                          color: text ? colors.ink : colors.muted,
                        }}
                      >
                        {text ? text.label : t("scanBatch.pickProduct")}
                      </Text>
                      {text?.note ? (
                        <Text numberOfLines={1} style={{ fontSize: 11, color: colors.muted }}>
                          {text.note}
                        </Text>
                      ) : null}
                    </View>
                    <FontAwesome6 name="chevron-down" size={12} color={colors.muted} />
                  </TouchableOpacity>

                  <View style={{ width: 96 }}>
                    <Input
                      value={draft.gramsText}
                      onChangeText={(v) => patch(draft.key, { gramsText: v })}
                      keyboardType="decimal-pad"
                      placeholder={t("scanBatch.weightPlaceholder")}
                      accessibilityLabel={t("scanBatch.weightLabel")}
                    />
                  </View>

                  {blank ? (
                    // Nothing to throw away yet; the gap keeps the rows aligned.
                    <View style={{ width: 16 }} />
                  ) : (
                    <TouchableOpacity
                      accessibilityLabel={t("scanBatch.removeRow")}
                      onPress={() => remove(draft.key)}
                      hitSlop={8}
                      style={{ width: 16, alignItems: "center" }}
                    >
                      <FontAwesome6 name="xmark" size={15} color={colors.muted} />
                    </TouchableOpacity>
                  )}
                </View>

                {part && isAllergen(part, allergens) && (
                  <View style={{ flexDirection: "row" }}>
                    <AllergyTag label={t("allergy.flag")} />
                  </View>
                )}
                {draft.confidence === "low" && draft.reason && (
                  <Text className="text-xs" style={{ color: colors.warn }}>
                    {t(`scan.reason.${draft.reason}`)}
                  </Text>
                )}
                {noWeight && (
                  <Text className="text-xs" style={{ color: colors.danger }}>
                    {t("scanBatch.needsWeight")}
                  </Text>
                )}
              </Card>
            );
          })}

          <Text className="text-center text-xs text-muted">{t("scanBatch.weightHint")}</Text>
          {status.missingWeight.length > 0 && (
            <Text className="text-center text-xs" style={{ color: colors.danger }}>
              {t("scanBatch.blocked", { count: status.missingWeight.length })}
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <PartPicker
        open={picking != null}
        selectedId={picking ? (drafts.find((d) => d.key === picking)?.partId ?? null) : null}
        allergens={allergens}
        onClose={() => setPicking(null)}
        onPick={(p) => {
          if (picking) patch(picking, { partId: p.id, confidence: "high", reason: null });
          setPicking(null);
        }}
      />
    </>
  );
}

/**
 * One component of the plan: what is already bought, and what this trolley
 * would add on top of it, against the target.
 */
function TargetBar({
  label,
  color,
  row,
}: {
  label: string;
  color: string;
  row: RowPreview;
}) {
  const target = row.targetG > 0 ? row.targetG : 1;
  const savedPct = Math.min(1, row.savedG / target);
  // The pending share sits beside the saved one, never pushing past the end.
  const addingPct = Math.min(1 - savedPct, row.addingG / target);
  return (
    <View style={{ gap: 3 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
          <Text style={{ fontSize: 12, color: colors.ink }}>{label}</Text>
        </View>
        <Text style={{ fontSize: 12, color: row.done ? colors.good : colors.muted }}>
          {row.totalG} / {row.targetG} g
          {row.addingG > 0 ? ` (+${row.addingG})` : ""}
          {row.done ? " ✓" : ""}
        </Text>
      </View>
      <View
        style={{
          height: 5,
          borderRadius: 3,
          backgroundColor: "#ffecd2",
          overflow: "hidden",
          flexDirection: "row",
        }}
      >
        <View style={{ width: `${savedPct * 100}%`, backgroundColor: color }} />
        <View style={{ width: `${addingPct * 100}%`, backgroundColor: color, opacity: 0.45 }} />
      </View>
    </View>
  );
}

/** The list always offers one empty row, so there is never a step before typing. */
function withTrailingBlank(drafts: ScanDraft[]): ScanDraft[] {
  const last = drafts[drafts.length - 1];
  return last && isBlank(last) ? drafts : [...drafts, emptyDraft()];
}

const roundButton = {
  width: 44,
  height: 44,
  borderRadius: 999,
  backgroundColor: "rgba(0,0,0,0.45)",
  alignItems: "center" as const,
  justifyContent: "center" as const,
};
