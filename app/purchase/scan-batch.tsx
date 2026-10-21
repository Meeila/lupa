import { FontAwesome6 } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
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

import { scanLabel, scanSupported } from "../../lib/ai/onDeviceScan";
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
 * Scan a whole shop: photograph label after label, then fix the list once.
 *
 * Logging a dozen purchases through the single-purchase form means a dozen
 * round trips through a modal, which is the part that wore thin. Here the
 * camera comes straight back, every shot becomes a row, and nothing is
 * written until the list is right — so a wrong guess costs an edit, not a
 * re-entry.
 */
export default function ScanBatch() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { petId: petIdParam, stockUpId: stockUpIdParam } = useLocalSearchParams<{
    petId?: string;
    stockUpId?: string;
  }>();
  const stockUpId = stockUpIdParam ? Number(stockUpIdParam) : null;
  const activeId = useActivePetId();
  const petId = petIdParam ? Number(petIdParam) : (activeId.data ?? null);

  const [drafts, setDrafts] = useState<ScanDraft[]>([]);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  /** The camera opens by itself once; after that it is a button, or cancelling would loop. */
  const opened = useRef(false);

  const storedAllergies = useQuery({
    queryKey: ["allergies", petId],
    queryFn: () => listAllergies(petId!),
    enabled: petId != null,
  });
  const allergens = parseAllergens((storedAllergies.data ?? []).map((r) => r.ingredient));

  const status = statusOf(drafts);

  const shoot = async () => {
    if (scanning) return;
    setScanning(true);
    try {
      const outcome = await scanLabel("camera");
      if (outcome.ok) {
        setDrafts((d) => [...d, draftFromScan(outcome.result)]);
        return;
      }
      if (!("cancelled" in outcome)) Alert.alert(t("scan.failedTitle"), outcome.message);
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (opened.current || !scanSupported) return;
    opened.current = true;
    void shoot();
    // Deliberately once, on open: shoot() is recreated every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        const part = draft.partId ? getAnimalPart(draft.partId) : null;
        const split = splitForPart(part?.id ?? null, grams);
        await insertPurchase({
          petId,
          purchasedAt: now,
          grams,
          animalPartId: part?.id ?? null,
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

  if (!scanSupported) {
    return (
      <>
        <Stack.Screen options={{ title: t("scanBatch.title") }} />
        <View className="flex-1 items-center justify-center bg-bg px-8">
          <Text className="text-center text-sm text-muted">{t("scan.unsupported")}</Text>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: t("scanBatch.title"),
          headerLeft: () => (
            <TouchableOpacity onPress={leave} activeOpacity={0.7} hitSlop={8}>
              <Text style={{ fontSize: 16, color: colors.muted }}>{t("common.cancel")}</Text>
            </TouchableOpacity>
          ),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          className="bg-bg"
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {drafts.length === 0 ? (
            <Card>
              <Text className="text-sm text-muted">{t("scanBatch.empty")}</Text>
            </Card>
          ) : (
            <Card className="gap-1">
              <Text className="text-sm font-semibold text-ink">
                {t("scanBatch.count", { count: drafts.length })}
              </Text>
              <Text className="text-xs text-muted">
                {t("scanBatch.total", { kg: formatKg(status.totalGrams) })}
              </Text>
            </Card>
          )}

          {drafts.map((draft) => {
            const part = draft.partId ? getAnimalPart(draft.partId) : null;
            const flagged = part ? isAllergen(part, allergens) : false;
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
                  {flagged && <AllergyTag label={t("allergy.flag")} />}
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

                {draft.confidence === "low" && (
                  <Text className="text-xs" style={{ color: colors.warn }}>
                    {t(`scan.reason.${draft.reason ?? "unrecognised"}`)}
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
            label={scanning ? t("scanBatch.scanning") : t("scanBatch.another")}
            variant="secondary"
            disabled={scanning}
            onPress={() => void shoot()}
          />
          {scanning && <ActivityIndicator />}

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
