import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePausedDays } from "../../lib/hooks/usePausedDays";
import { usePet } from "../../lib/hooks/usePets";
import { formatDate } from "../../lib/i18n/dates";
import { partText } from "../../lib/i18n/catalogue";
import { formatKg } from "../../lib/i18n/numbers";
import { ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";

import {
  archiveStockUp,
  deleteStockUp as deletePlanQuery,
  getStockUp,
  getStockUpPurchases,
  purchaseTotalsForStockUp,
  updateStockUpTargets,
} from "../../lib/db/queries/stockUp";
import { getAnimalPart, splitForPart } from "../../lib/domain/animalParts";
import { ageMonths, compositionFor, parseCompositionOverride } from "../../lib/domain/barf";
import { draftGrams, emptyDraft, gramsToText } from "../../lib/domain/scanDrafts";
import { deletePurchase, updatePurchase } from "../../lib/db/queries/purchases";
import { recomputeStock } from "../../lib/domain/stock";
import { recomputeStockUpStatus } from "../../lib/domain/recomputeStockUpStatus";
import {
  componentBalance,
  describeCarryover,
  isSignificant,
  planAdjustment,
} from "../../lib/domain/carryover";
import { setCarryover } from "../../lib/db/queries/carryover";
import {
  computeTargets,
  isPlanArchived,
  planProgress,
  planRange,
  ROW_COLOR,
  ROW_ORDER,
  type RowKey,
} from "../../lib/domain/stockUp";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Pill } from "../../lib/ui/Pill";
import { ItemRow } from "../../lib/ui/ItemRow";
import { PartPicker } from "../../lib/ui/PartPicker";
import colors from "../../lib/ui/colors";
import { useTranslation } from "react-i18next";
import { rowLabels } from "../../lib/i18n/labels";

/** Only `gramsText` matters here; the rest is what draftGrams expects. */
const BLANK_DRAFT = emptyDraft();

export default function StockUpDetail() {
  const { t, i18n } = useTranslation();
  const rows = rowLabels(t);
  const { id } = useLocalSearchParams<{ id: string }>();
  const planId = Number(id);
  const qc = useQueryClient();

  const plan = useQuery({
    queryKey: ["stock-up", planId],
    queryFn: () => getStockUp(planId),
    enabled: Number.isFinite(planId),
  });

  const pet = usePet(plan.data?.petId ?? null);
  const paused = usePausedDays(plan.data?.petId ?? null);

  const totals = useQuery({
    queryKey: ["stock-up-totals", planId],
    queryFn: () => purchaseTotalsForStockUp(planId),
    enabled: Number.isFinite(planId),
  });

  /** Weights being typed, by purchase id; absent means "as stored". */
  const [weights, setWeights] = useState<Record<number, string>>({});
  const [picking, setPicking] = useState<number | null>(null);

  const purchases = useQuery({
    queryKey: ["stock-up-purchases", planId],
    queryFn: () => getStockUpPurchases(planId),
    enabled: Number.isFinite(planId),
  });

  if (plan.isLoading || totals.isLoading || purchases.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }
  if (!plan.data) {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <Text className="text-sm text-muted">{t("stockUp.planGone")}</Text>
      </View>
    );
  }

  const data = plan.data;
  const progress = planProgress(data, totals.data!);

  const targets: Record<RowKey, number> = {
    muscleG: data.targetMuscleG,
    boneG: data.targetBoneG,
    organsG: data.targetOrgansG,
    liverG: data.targetLiverG,
    vegG: data.targetVegG,
    fruitsG: data.targetFruitsG,
  };

  const range = data.startedAt ? planRange(data.startedAt, data.targetDays, paused) : null;

  const totalTargetG = Object.values(targets).reduce((s, v) => s + v, 0);
  const totalCurrentG = Object.values(progress.totals).reduce((s, v) => s + v, 0);
  const adjustAction = planAdjustment(
    targets,
    progress.totals,
    data.targetDays,
    data.dailyGramsSnapshot,
  );

  const confirmArchive = () => {
    Alert.alert(
      t("stockUp.archiveTitle"),
      t("stockUp.archiveBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("stockUp.archive"),
          onPress: async () => {
            await archiveStockUp(data.id);
            void qc.invalidateQueries();
            router.back();
          },
        },
      ],
    );
  };

  const adjustDaysToActual = () => {
    if (!pet.data || !totals.data) return;
    const totalCurrentG = Object.values(progress.totals).reduce((s, v) => s + v, 0);
    if (totalCurrentG <= 0) {
      Alert.alert(t("stockUp.noPurchasesTitle"), t("stockUp.noPurchasesBody"));
      return;
    }
    const action = planAdjustment(
      targets,
      progress.totals,
      data.targetDays,
      data.dailyGramsSnapshot,
    );
    if (action.type === "none") {
      Alert.alert(t("stockUp.alreadyAccurateTitle"), t("stockUp.alreadyAccurateBody"));
      return;
    }
    if (action.type === "balance") {
      // Right total, wrong mix — the day count can't express this, so go
      // straight to the correction rather than dead-ending.
      offerCarryover(action.balance);
      return;
    }
    const newDays = action.newDays;
    Alert.alert(
      t("stockUp.adjustTitle", { days: newDays }),
      t("stockUp.adjustBody", {
        kg: formatKg(totalCurrentG),
        grams: data.dailyGramsSnapshot,
      }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("stockUp.adjust"),
          onPress: async () => {
            const isPuppy = ageMonths(pet.data!.birthdate) < 12;
            const ratios =
              parseCompositionOverride(pet.data!.profile.compositionOverride) ??
              compositionFor(pet.data!.species, pet.data!.profile.feedsBones, pet.data!.profile.hasVeggies, isPuppy);
            const newTargets = computeTargets(data.dailyGramsSnapshot, newDays, ratios);
            await updateStockUpTargets(data.id, newDays, newTargets);
            await recomputeStockUpStatus(data);
            void qc.invalidateQueries();

            // Adjusting rebuilds targets at the ideal ratios, which would quietly
            // forgive an imbalance. Offer to carry it instead — measured against
            // the targets the plan now has.
            const balance = componentBalance(newTargets, progress.totals);
            if (isSignificant(balance)) {
              offerCarryover(balance);
            }
          },
        },
      ],
    );
  };

  /**
   * A plan can end heavy on one component and light on another. Rather than let
   * that drift, offer to move the difference onto the next plan's targets.
   */
  const offerCarryover = (balance: ReturnType<typeof componentBalance>) => {
    const summary = describeCarryover(balance, rows);
    Alert.alert(
      t("stockUp.balanceTitle"),
      t("stockUp.balanceBody", { summary }),
      [
        { text: t("stockUp.startFresh"), style: "cancel" },
        {
          text: t("stockUp.carryOver"),
          onPress: async () => {
            await setCarryover(data.petId, balance);
            void qc.invalidateQueries();
          },
        },
      ],
    );
  };

  /** Writes a row's weight once the field is done, and re-splits it. */
  const saveWeight = async (purchaseId: number) => {
    const row = purchases.data?.find((p) => p.id === purchaseId);
    const typed = weights[purchaseId];
    if (!row || typed == null) return;
    const grams = draftGrams({ ...BLANK_DRAFT, gramsText: typed });
    if (grams == null || grams === row.grams) {
      // Nothing usable typed: fall back to what is stored rather than wipe it.
      setWeights((w) => {
        const { [purchaseId]: _, ...rest } = w;
        return rest;
      });
      return;
    }
    await savePurchaseFields(row.id, row.animalPartId, grams);
  };

  const pickProductFor = async (purchaseId: number, partId: string) => {
    const row = purchases.data?.find((p) => p.id === purchaseId);
    if (!row) return;
    await savePurchaseFields(row.id, partId, row.grams);
  };

  /** One write for both edits, since each changes how the purchase splits. */
  const savePurchaseFields = async (id: number, partId: string | null, grams: number) => {
    const split = splitForPart(partId, grams);
    await updatePurchase(id, {
      grams,
      animalPartId: partId,
      meatG: split?.muscleG ?? null,
      boneG: split?.boneG ?? null,
      organsG: split?.organsG ?? null,
      liverG: split?.liverG ?? null,
      vegG: split?.vegG ?? null,
      fruitsG: split?.fruitsG ?? null,
    });
    setWeights((w) => {
      const { [id]: _, ...rest } = w;
      return rest;
    });
    await recomputeStock(data.petId);
    await recomputeStockUpStatus(data);
    void qc.invalidateQueries();
  };

  const confirmRemovePurchase = (purchaseId: number) =>
    Alert.alert(t("purchaseRow.deleteTitle"), t("purchaseRow.deleteBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => void removePurchase(purchaseId),
      },
    ]);

  const removePurchase = async (purchaseId: number) => {
    await deletePurchase(purchaseId);
    await recomputeStock(data.petId);
    await recomputeStockUpStatus(data);
    void qc.invalidateQueries();
  };

  const confirmDelete = () => {
    Alert.alert(
      t("stockUp.deleteTitle"),
      t("stockUp.deleteBody"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: async () => {
            await deletePlanQuery(data.id);
            await recomputeStock(data.petId);
            void qc.invalidateQueries();
            router.back();
          },
        },
      ],
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: t("stock.planTitle", { count: data.targetDays }) }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <View style={{ gap: 12 }}>
            <Card className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs uppercase tracking-wider text-muted">
                  {t("stockUp.kicker", { count: data.targetDays })}
                </Text>
                {progress.complete && <Pill label={t("stock.complete")} tone="good" />}
                {data.archivedAt && <Pill label={t("stock.archived")} tone="neutral" />}
              </View>
              <View className="flex-row items-end gap-2">
                <Text className="text-4xl font-bold text-ink">
                  {formatKg(totalCurrentG)}
                </Text>
                <Text className="pb-2 text-base text-muted">
                  / {formatKg(totalTargetG)} kg
                </Text>
              </View>
              {range ? (
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm text-ink">
                    {formatDate(range.from, "weekdayDayMonth")} → {formatDate(range.to, "weekdayDayMonth")}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    hitSlop={8}
                    onPress={() => router.push(`/stock-up/new?planId=${data.id}` as any)}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "600", color: colors.brand }}>
                      {t("common.edit")}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm text-muted">{t("stockUp.noDatesSet")}</Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    hitSlop={8}
                    onPress={() => router.push(`/stock-up/new?planId=${data.id}` as any)}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "600", color: colors.brand }}>
                      {t("stockUp.setDates")}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              <Text className="text-xs text-muted">
                {t("stock.createdOn", { date: formatDate(data.createdAt, "dayMonthYear") })}
              </Text>
            </Card>

            <Card className="gap-3">
              <Text className="text-sm font-semibold text-ink">{t("stockUp.targets")}</Text>
              {ROW_ORDER.map((k) => {
                const target = targets[k];
                if (target <= 0) return null;
                return (
                  <PlanTargetRow
                    key={k}
                    label={rows[k]}
                    color={ROW_COLOR[k]}
                    currentG={progress.totals[k]}
                    targetG={target}
                    done={progress.completedRows[k]}
                  />
                );
              })}
            </Card>

            {/* Shopping happens while the batch is being fed, not only before
                it starts — a plan takes purchases until it is over. */}
            {!isPlanArchived(data, new Date(), paused) && (
              <Button
                label={t("stockUp.logPurchase")}
                onPress={() => router.push(`/purchase/add?stockUpId=${data.id}` as any)}
              />
            )}

            {purchases.data && purchases.data.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text className="text-sm font-semibold text-ink">
                  {t("stockUp.purchasesTitle", { count: purchases.data.length })}
                </Text>
                <Text className="text-xs text-muted">{t("stockUp.purchasesHint")}</Text>
                {purchases.data.map((p) => {
                  const part = p.animalPartId ? getAnimalPart(p.animalPartId) : null;
                  const text = part ? partText(part, i18n.language) : null;
                  return (
                    <ItemRow
                      key={p.id}
                      label={text?.label ?? null}
                      note={text?.note}
                      placeholder={t("scanBatch.pickProduct")}
                      gramsText={weights[p.id] ?? gramsToText(p.grams, i18n.language)}
                      onPickProduct={() => setPicking(p.id)}
                      onChangeWeight={(v) => setWeights((w) => ({ ...w, [p.id]: v }))}
                      onFinishWeight={() => void saveWeight(p.id)}
                      onRemove={() => confirmRemovePurchase(p.id)}
                    />
                  );
                })}
              </View>
            )}

            {!data.archivedAt && totalCurrentG > 0 && (
              <Button
                label={
                  adjustAction.type === "days"
                    ? t("stockUp.adjustToDays", { count: adjustAction.newDays })
                    : adjustAction.type === "balance"
                      ? t("stockUp.balanceNextPlan")
                      : t("stockUp.targetsMatch")
                }
                variant="secondary"
                disabled={adjustAction.type === "none"}
                onPress={adjustDaysToActual}
              />
            )}

          </View>

          <View style={{ gap: 8, marginTop: 16 }}>
            {!data.archivedAt && (
              <Button label={t("stockUp.archivePlan")} variant="ghost" onPress={confirmArchive} />
            )}
            <Button label={t("stockUp.deletePlan")} variant="danger" onPress={confirmDelete} />
          </View>
      </ScrollView>

      <PartPicker
        open={picking != null}
        selectedId={
          picking != null
            ? (purchases.data?.find((p) => p.id === picking)?.animalPartId ?? null)
            : null
        }
        allergens={[]}
        onClose={() => setPicking(null)}
        onPick={(part) => {
          if (picking != null) void pickProductFor(picking, part.id);
          setPicking(null);
        }}
      />
    </>
  );
}

function PlanTargetRow({
  label,
  color,
  currentG,
  targetG,
  done,
}: {
  label: string;
  color: string;
  currentG: number;
  targetG: number;
  done: boolean;
}) {
  const pct = targetG > 0 ? Math.min(1, currentG / targetG) : 1;
  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
          <Text className="text-sm text-ink">{label}</Text>
          {done && (
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: colors.good,
                alignItems: "center",
                justifyContent: "center",
                marginLeft: 4,
              }}
            >
              <Text style={{ fontSize: 11, color: "#ffffff", fontWeight: "700" }}>✓</Text>
            </View>
          )}
        </View>
        <Text
          className="text-sm font-medium"
          style={{ color: done ? colors.good : colors.ink }}
        >
          {currentG} / {targetG} g
        </Text>
      </View>
      <View
        style={{
          height: 6,
          borderRadius: 4,
          backgroundColor: "#ffecd2",
          overflow: "hidden",
        }}
      >
        <View style={{ width: `${pct * 100}%`, height: "100%", backgroundColor: done ? colors.good : color }} />
      </View>
    </View>
  );
}
