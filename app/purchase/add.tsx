import { FontAwesome6 } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { getStockUp, listStockUps } from "../../lib/db/queries/stockUp";
import { isAllergen, parseAllergens } from "../../lib/domain/allergies";
import { getAnimalPart, splitForPart } from "../../lib/domain/animalParts";
import { recomputeStock } from "../../lib/domain/stock";
import { activePlan, isPlanArchived } from "../../lib/domain/stockUp";
import {
  draftFromScan,
  draftGrams,
  emptyDraft,
  statusOf,
  type ScanDraft,
} from "../../lib/domain/scanDrafts";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { ensureNotificationPermission } from "../../lib/notifications/permissions";
import { partText } from "../../lib/i18n/catalogue";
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
  const [drafts, setDrafts] = useState<ScanDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);

  const storedAllergies = useQuery({
    queryKey: ["allergies", petId],
    queryFn: () => listAllergies(petId!),
    enabled: petId != null,
  });
  const allergens = parseAllergens((storedAllergies.data ?? []).map((r) => r.ingredient));
  const status = statusOf(drafts);

  const addFromPhoto = async (uri: string) => {
    const outcome = await scanImage(uri);
    setDrafts((d) => [
      ...d,
      outcome.ok
        ? { ...draftFromScan(outcome.result, i18n.language), photoUri: uri }
        : { ...emptyDraft(), photoUri: uri, reason: "no_text" as const },
    ]);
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
    setDrafts((d) => d.map((row) => (row.key === key ? { ...row, ...change } : row)));

  const remove = (key: string) => setDrafts((d) => d.filter((row) => row.key !== key));

  const leave = () => {
    if (!drafts.length) {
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

            <TouchableOpacity
              accessibilityLabel={t("addPurchases.addByHand")}
              onPress={() => setDrafts((d) => [...d, emptyDraft()])}
              hitSlop={10}
              style={roundButton}
            >
              <FontAwesome6 name="pen" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── The shots so far ───────────────────────────────────────── */}
        {drafts.some((d) => d.photoUri) && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 76 }}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}
          >
            {drafts.map((d, i) =>
              d.photoUri ? (
                <Image
                  key={d.key}
                  source={{ uri: d.photoUri }}
                  accessibilityLabel={t("addPurchases.shotNumber", { number: i + 1 })}
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                />
              ) : null,
            )}
          </ScrollView>
        )}

        {/* ── What will be saved ─────────────────────────────────────── */}
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {drafts.length === 0 ? (
            <Card>
              <Text className="text-sm text-muted">{t("addPurchases.empty")}</Text>
            </Card>
          ) : (
            <Text className="text-xs text-muted">
              {t("scanBatch.count", { count: drafts.length })} ·{" "}
              {t("scanBatch.total", { kg: formatKg(status.totalGrams) })}
            </Text>
          )}

          {drafts.map((draft) => {
            const part = draft.partId ? getAnimalPart(draft.partId) : null;
            const noWeight = draftGrams(draft) == null;
            return (
              <Card key={draft.key} className="gap-2">
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setPicking(draft.key)}
                    style={{ flex: 1 }}
                  >
                    <Text
                      className={part ? "text-sm font-semibold text-ink" : "text-sm font-semibold text-brand"}
                    >
                      {part ? partText(part, i18n.language).label : t("scanBatch.pickProduct")}
                    </Text>
                    {part && partText(part, i18n.language).note ? (
                      <Text className="text-xs text-muted">{partText(part, i18n.language).note}</Text>
                    ) : null}
                  </TouchableOpacity>
                  {part && isAllergen(part, allergens) && <AllergyTag label={t("allergy.flag")} />}
                  <TouchableOpacity
                    accessibilityLabel={t("scanBatch.removeRow")}
                    onPress={() => remove(draft.key)}
                    hitSlop={8}
                  >
                    <FontAwesome6 name="xmark" size={16} color={colors.muted} />
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Input
                      value={draft.gramsText}
                      onChangeText={(v) => patch(draft.key, { gramsText: v })}
                      keyboardType="decimal-pad"
                      placeholder={t("scanBatch.weightPlaceholder")}
                      accessibilityLabel={t("scanBatch.weightLabel")}
                    />
                  </View>
                  <Text className="text-xs text-muted" style={{ width: 96 }}>
                    {t("scanBatch.weightHint")}
                  </Text>
                </View>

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

          <Button
            label={
              status.ready.length
                ? t("scanBatch.saveAll", { count: status.ready.length })
                : t("scanBatch.saveNothing")
            }
            disabled={!status.ready.length || saving || status.missingWeight.length > 0}
            onPress={() => void saveAll()}
          />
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

const roundButton = {
  width: 44,
  height: 44,
  borderRadius: 999,
  backgroundColor: "rgba(0,0,0,0.45)",
  alignItems: "center" as const,
  justifyContent: "center" as const,
};
