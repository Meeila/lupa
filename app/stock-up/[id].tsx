import { router, Stack, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePet } from "../../lib/hooks/usePets";
import { format } from "date-fns";
import { ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";

import {
  archiveStockUp,
  deleteStockUp as deletePlanQuery,
  getStockUp,
  getStockUpPurchases,
  purchaseTotalsForStockUp,
  updateStockUpTargets,
} from "../../lib/db/queries/stockUp";
import { ageMonths, compositionFor, parseCompositionOverride } from "../../lib/domain/barf";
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
  isPlanFeeding,
  planProgress,
  planRange,
  ROW_COLOR,
  ROW_LABEL,
  ROW_ORDER,
  type RowKey,
} from "../../lib/domain/stockUp";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Pill } from "../../lib/ui/Pill";
import colors from "../../lib/ui/colors";

export default function StockUpDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const planId = Number(id);
  const qc = useQueryClient();

  const plan = useQuery({
    queryKey: ["stock-up", planId],
    queryFn: () => getStockUp(planId),
    enabled: Number.isFinite(planId),
  });

  const pet = usePet(plan.data?.petId ?? null);

  const totals = useQuery({
    queryKey: ["stock-up-totals", planId],
    queryFn: () => purchaseTotalsForStockUp(planId),
    enabled: Number.isFinite(planId),
  });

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
        <Text className="text-sm text-muted">This plan no longer exists.</Text>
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

  const range = data.startedAt ? planRange(data.startedAt, data.targetDays) : null;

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
      "Archive this plan?",
      "It will be hidden from the active list but stays in history.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Archive",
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
      Alert.alert("No purchases logged yet", "Log purchases first.");
      return;
    }
    const action = planAdjustment(
      targets,
      progress.totals,
      data.targetDays,
      data.dailyGramsSnapshot,
    );
    if (action.type === "none") {
      Alert.alert("Already accurate", "This plan matches what you bought, in length and in mix.");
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
      `Adjust to ${newDays} days?`,
      `Based on ${(totalCurrentG / 1000).toFixed(2)} kg logged at ${data.dailyGramsSnapshot} g/day.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Adjust",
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
    const summary = describeCarryover(balance, ROW_LABEL);
    Alert.alert(
      "Balance the next plan?",
      `This batch came out ${summary}. Carry that to your next stock-up so the diet evens out?`,
      [
        { text: "No, start fresh", style: "cancel" },
        {
          text: "Carry it over",
          onPress: async () => {
            await setCarryover(data.petId, balance);
            void qc.invalidateQueries();
          },
        },
      ],
    );
  };

  const confirmDelete = () => {
    Alert.alert(
      "Delete this plan?",
      "The plan is removed. Linked purchases stay in your history but lose the plan link.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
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
      <Stack.Screen options={{ title: `${data.targetDays}-day stock-up` }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}>
        <View style={{ gap: 12 }}>
            <Card className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs uppercase tracking-wider text-muted">
                  Stock-up · {data.targetDays} days
                </Text>
                {progress.complete && <Pill label="Complete ✓" tone="good" />}
                {data.archivedAt && <Pill label="Archived" tone="neutral" />}
              </View>
              <View className="flex-row items-end gap-2">
                <Text className="text-4xl font-bold text-ink">
                  {(totalCurrentG / 1000).toFixed(2)}
                </Text>
                <Text className="pb-2 text-base text-muted">
                  / {(totalTargetG / 1000).toFixed(2)} kg
                </Text>
              </View>
              {range ? (
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm text-ink">
                    {format(range.from, "EEE, MMM d")} → {format(range.to, "EEE, MMM d")}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    hitSlop={8}
                    onPress={() => router.push(`/stock-up/new?planId=${data.id}` as any)}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "600", color: colors.brand }}>
                      Edit
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm text-muted">No dates set</Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    hitSlop={8}
                    onPress={() => router.push(`/stock-up/new?planId=${data.id}` as any)}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "600", color: colors.brand }}>
                      Set dates
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              <Text className="text-xs text-muted">
                Created {format(data.createdAt, "MMM d, yyyy")}
              </Text>
            </Card>

            <Card className="gap-3">
              <Text className="text-sm font-semibold text-ink">Targets</Text>
              {ROW_ORDER.map((k) => {
                const target = targets[k];
                if (target <= 0) return null;
                return (
                  <PlanTargetRow
                    key={k}
                    label={ROW_LABEL[k]}
                    color={ROW_COLOR[k]}
                    currentG={progress.totals[k]}
                    targetG={target}
                    done={progress.completedRows[k]}
                  />
                );
              })}
            </Card>

            {!data.archivedAt &&
              (isPlanFeeding(data.startedAt ?? null) ? (
                <Card className="gap-1">
                  <Text className="text-sm font-semibold text-ink">Feeding from this batch</Text>
                  <Text className="text-xs text-muted">
                    This plan started, so its purchases are locked. Stock up before the start day, or
                    edit the dates above.
                  </Text>
                </Card>
              ) : (
                <Button
                  label="Log a purchase"
                  onPress={() => router.push(`/purchase/new?stockUpId=${data.id}` as any)}
                />
              ))}

            {!data.archivedAt && totalCurrentG > 0 && (
              <Button
                label={
                  adjustAction.type === "days"
                    ? `Adjust target to ${adjustAction.newDays} days (from purchases)`
                    : adjustAction.type === "balance"
                      ? "Balance the next plan from this one"
                      : "Targets match your purchases"
                }
                variant="secondary"
                disabled={adjustAction.type === "none"}
                onPress={adjustDaysToActual}
              />
            )}

          </View>

          <View style={{ gap: 8, marginTop: 16 }}>
            {!data.archivedAt && (
              <Button label="Archive plan" variant="ghost" onPress={confirmArchive} />
            )}
            <Button label="Delete plan" variant="danger" onPress={confirmDelete} />
          </View>
      </ScrollView>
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
