import { router, Stack, useLocalSearchParams } from "expo-router";
import { useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePet } from "../../lib/hooks/usePets";
import { format, startOfDay } from "date-fns";
import { ActivityIndicator, Alert, FlatList, Text, TouchableOpacity, View } from "react-native";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";

import { deletePurchase } from "../../lib/db/queries/purchases";
import {
  archiveStockUp,
  deleteStockUp as deletePlanQuery,
  getStockUp,
  getStockUpPurchases,
  purchaseTotalsForStockUp,
  setStockUpStartedAt,
  updateStockUpTargets,
} from "../../lib/db/queries/stockUp";
import { ageMonths, compositionFor, parseCompositionOverride } from "../../lib/domain/barf";
import { getAnimalPart } from "../../lib/domain/animalParts";
import { recomputeStock } from "../../lib/domain/stock";
import { recomputeStockUpStatus } from "../../lib/domain/recomputeStockUpStatus";
import {
  computeTargets,
  isPlanFeeding,
  planProgress,
  ROW_COLOR,
  ROW_LABEL,
  ROW_ORDER,
  type RowKey,
} from "../../lib/domain/stockUp";
import { DateField } from "../../lib/ui/DateField";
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

  const totalTargetG = Object.values(targets).reduce((s, v) => s + v, 0);
  const totalCurrentG = Object.values(progress.totals).reduce((s, v) => s + v, 0);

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
    const newDays = Math.max(1, Math.floor(totalCurrentG / data.dailyGramsSnapshot));
    if (newDays === data.targetDays) {
      Alert.alert("Already accurate", `Target is already ${newDays} days.`);
      return;
    }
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
      <FlatList
        data={purchases.data ?? []}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
        ListHeaderComponent={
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

            {!data.archivedAt && (
              <StartDayCard
                startedAt={data.startedAt ?? null}
                onSet={async (date) => {
                  await setStockUpStartedAt(data.id, date);
                  void qc.invalidateQueries({ queryKey: ["stock-up", data.id] });
                  void qc.invalidateQueries({ queryKey: ["stock-ups", data.petId] });
                }}
              />
            )}

            {!data.archivedAt &&
              (isPlanFeeding(data.startedAt ?? null) ? (
                <Card className="gap-1">
                  <Text className="text-sm font-semibold text-ink">Feeding from this batch</Text>
                  <Text className="text-xs text-muted">
                    This plan started, so its purchases are locked. Stock up before the start day, or
                    change the start day above.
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
                label={`Adjust target to ${Math.max(1, Math.floor(totalCurrentG / data.dailyGramsSnapshot))} days (from purchases)`}
                variant="secondary"
                onPress={adjustDaysToActual}
              />
            )}

            {purchases.data && purchases.data.length > 0 && (
              <Text className="px-1 text-xs uppercase tracking-wider text-muted mt-2">
                Purchases in this plan
              </Text>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const part = item.animalPartId ? getAnimalPart(item.animalPartId) : null;
          return (
            <PlanPurchaseRow
              onEdit={() => router.push(`/purchase/new?purchaseId=${item.id}` as any)}
              onDelete={async () => {
                await deletePurchase(item.id);
                if (plan.data) {
                  await recomputeStockUpStatus(plan.data);
                  await recomputeStock(plan.data.petId);
                }
                void qc.invalidateQueries();
              }}
            >
              <Card className="gap-2">
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-sm font-semibold text-ink">
                      {part ? part.label : "Unspecified meat"}
                      {part?.note ? <Text className="text-muted"> · {part.note}</Text> : null}
                    </Text>
                    <Text className="text-xs text-muted">
                      {format(item.purchasedAt, "EEE, MMM d · HH:mm")}
                    </Text>
                  </View>
                  <Text className="text-base font-semibold text-ink">
                    {(item.grams / 1000).toFixed(2)} kg
                  </Text>
                </View>
                {(item.meatG || item.boneG || item.organsG || item.liverG || item.vegG || item.fruitsG) ? (
                  <View className="flex-row flex-wrap gap-2">
                    {!!item.meatG && <Pill label={`${item.meatG} g muscle`} tone="brand" />}
                    {!!item.boneG && <Pill label={`${item.boneG} g bone`} tone="neutral" />}
                    {!!item.liverG && <Pill label={`${item.liverG} g liver`} tone="bad" />}
                    {!!item.organsG && <Pill label={`${item.organsG} g organs`} tone="warn" />}
                    {!!item.vegG && <Pill label={`${item.vegG} g veg`} tone="good" />}
                    {!!item.fruitsG && <Pill label={`${item.fruitsG} g fruit`} tone="good" />}
                  </View>
                ) : null}
              </Card>
            </PlanPurchaseRow>
          );
        }}
        ListFooterComponent={
          <View style={{ gap: 8, marginTop: 16 }}>
            {!data.archivedAt && (
              <Button label="Archive plan" variant="ghost" onPress={confirmArchive} />
            )}
            <Button label="Delete plan" variant="danger" onPress={confirmDelete} />
          </View>
        }
      />
    </>
  );
}

function StartDayCard({
  startedAt,
  onSet,
}: {
  startedAt: Date | null;
  onSet: (date: Date | null) => Promise<void>;
}) {
  // DateField uses YYYY-MM-DD; format / parse around it.
  const isoValue = startedAt ? format(startedAt, "yyyy-MM-dd") : null;
  const today = startOfDay(new Date());
  const upcoming = startedAt != null && startOfDay(startedAt) > today;
  const oneYearOut = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());

  const pickDate = async (v: string) => {
    const [y, m, d] = v.split("-").map((s) => parseInt(s, 10));
    if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
      await onSet(new Date(y, m - 1, d));
    }
  };

  return (
    <Card className="gap-2">
      <Text className="text-sm font-semibold text-ink">
        {startedAt ? "Feeding from this plan" : "Set a start day"}
      </Text>
      <Text className="text-xs text-muted">
        {startedAt
          ? `${upcoming ? "Starts" : "Started"} ${format(startedAt, "EEE, MMM d, yyyy")}`
          : "Pick the day you'll start feeding this batch — today or later."}
      </Text>
      <DateField
        value={isoValue}
        onChange={pickDate}
        placeholder={startedAt ? "Change start day" : "Tap to pick a date"}
        title="Start day"
        minimumDate={today}
        maximumDate={oneYearOut}
        defaultDate={today}
      />
    </Card>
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

function PlanPurchaseRow({
  children,
  onEdit,
  onDelete,
}: {
  children: React.ReactNode;
  onEdit: () => void;
  onDelete: () => Promise<void> | void;
}) {
  const ref = useRef<SwipeableMethods | null>(null);
  const close = () => ref.current?.close();
  const handleDelete = () => {
    Alert.alert("Delete this purchase?", "It will be removed from the plan and history.", [
      { text: "Cancel", style: "cancel", onPress: close },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await onDelete();
          } catch (e: any) {
            Alert.alert("Couldn't delete", e?.message ?? "Try again.");
            close();
          }
        },
      },
    ]);
  };

  return (
    <ReanimatedSwipeable
      ref={ref}
      friction={2}
      rightThreshold={32}
      overshootRight={false}
      renderRightActions={() => (
        <View style={{ flexDirection: "row", alignItems: "stretch", paddingLeft: 8 }}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              close();
              onEdit();
            }}
            style={{
              width: 80,
              backgroundColor: colors.warn,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              marginRight: 8,
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "600" }}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleDelete}
            style={{
              width: 80,
              backgroundColor: colors.bad,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "600" }}>Delete</Text>
          </TouchableOpacity>
        </View>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
}
