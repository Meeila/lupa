import { router } from "expo-router";
import { useMemo, useRef } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ActivityIndicator, Alert, FlatList, Text, TouchableOpacity, View } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";

import { deletePurchase, listPurchases } from "../../lib/db/queries/purchases";
import { recomputeStock } from "../../lib/domain/stock";
import {
  listStockUps,
  purchaseTotalsForStockUp,
} from "../../lib/db/queries/stockUp";
import { getAnimalPart } from "../../lib/domain/animalParts";
import {
  leftoverFromPlans,
  planProgress,
  ROW_COLOR,
  ROW_LABEL,
  ROW_ORDER,
  type StockUpTotals,
  type Targets,
} from "../../lib/domain/stockUp";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePet } from "../../lib/hooks/usePets";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Pill } from "../../lib/ui/Pill";

export default function Stock() {
  const activeId = useActivePetId();
  const pet = usePet(activeId.data ?? null);
  const qc = useQueryClient();

  const plans = useQuery({
    queryKey: ["stock-ups", activeId.data],
    queryFn: () => (activeId.data ? listStockUps(activeId.data) : []),
    enabled: activeId.data != null,
  });

  const allPurchases = useQuery({
    queryKey: ["purchases", activeId.data],
    queryFn: () => (activeId.data ? listPurchases(activeId.data) : []),
    enabled: activeId.data != null,
  });

  const planTotalsQueries = useQueries({
    queries: (plans.data ?? []).map((p) => ({
      queryKey: ["stock-up-totals", p.id],
      queryFn: () => purchaseTotalsForStockUp(p.id),
    })),
  });

  const leftover: Targets | null = useMemo(() => {
    if (!plans.data) return null;
    const totalsByPlanId = new Map<number, StockUpTotals>();
    plans.data.forEach((p, i) => {
      const t = planTotalsQueries[i]?.data;
      if (t) totalsByPlanId.set(p.id, t);
    });
    return leftoverFromPlans(plans.data, totalsByPlanId);
  }, [plans.data, planTotalsQueries]);

  const leftoverTotalG =
    leftover != null
      ? leftover.muscleG +
        leftover.boneG +
        leftover.organsG +
        leftover.liverG +
        leftover.vegG +
        leftover.fruitsG
      : 0;

  if (plans.isLoading || !pet.data) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  const planList = plans.data ?? [];

  return (
    <FlatList
      data={planList}
      keyExtractor={(p) => String(p.id)}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <Button
            label="Plan a stock-up"
            onPress={() => router.push(`/stock-up/new?petId=${pet.data!.id}` as any)}
          />

          {leftover && leftoverTotalG > 0 && (
            <LeftoverBanner
              leftover={leftover}
              totalG={leftoverTotalG}
              onUse={() => {
                const params = new URLSearchParams();
                params.set("petId", String(pet.data!.id));
                if (leftover.muscleG > 0) params.set("leftoverMuscleG", String(leftover.muscleG));
                if (leftover.boneG > 0) params.set("leftoverBoneG", String(leftover.boneG));
                if (leftover.organsG > 0) params.set("leftoverOrgansG", String(leftover.organsG));
                if (leftover.liverG > 0) params.set("leftoverLiverG", String(leftover.liverG));
                if (leftover.vegG > 0) params.set("leftoverVegG", String(leftover.vegG));
                if (leftover.fruitsG > 0) params.set("leftoverFruitsG", String(leftover.fruitsG));
                router.push(`/stock-up/new?${params.toString()}` as any);
              }}
            />
          )}

          {planList.length > 0 && (
            <Text className="mt-2 px-1 text-xs uppercase tracking-wider text-muted">
              Stock-up plans
            </Text>
          )}
        </View>
      }
      renderItem={({ item, index }) => {
        const planTotals = planTotalsQueries[index]?.data;
        const progress = planTotals ? planProgress(item, planTotals) : null;
        const totalTarget =
          item.targetMuscleG +
          item.targetBoneG +
          item.targetOrgansG +
          item.targetLiverG +
          item.targetVegG +
          item.targetFruitsG;
        const totalCurrent = planTotals
          ? planTotals.muscleG +
            planTotals.boneG +
            planTotals.organsG +
            planTotals.liverG +
            planTotals.vegG +
            planTotals.fruitsG
          : 0;
        const pct = totalTarget > 0 ? Math.min(1, totalCurrent / totalTarget) : 0;

        return (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push(`/stock-up/${item.id}` as any)}
          >
            <Card className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-semibold text-ink">
                  {item.targetDays}-day stock-up
                </Text>
                {progress?.complete && <Pill label="Complete ✓" tone="good" />}
                {item.archivedAt && <Pill label="Archived" tone="neutral" />}
              </View>
              <Text className="text-xs text-muted">
                {format(item.createdAt, "MMM d")} · target {(totalTarget / 1000).toFixed(2)} kg
              </Text>
              <View className="mt-1 h-2 overflow-hidden rounded-full bg-border">
                <View
                  style={{
                    width: `${pct * 100}%`,
                    height: "100%",
                    backgroundColor: progress?.complete ? "#16a34a" : "#7c3aed",
                  }}
                />
              </View>
              <Text className="text-xs text-muted">
                {(totalCurrent / 1000).toFixed(2)} / {(totalTarget / 1000).toFixed(2)} kg
              </Text>
            </Card>
          </TouchableOpacity>
        );
      }}
      ListEmptyComponent={
        <Card>
          <Text className="text-sm text-muted">
            No stock-up plans yet. Tap "Plan a stock-up" to size your next batch and tick off
            purchases as you make them.
          </Text>
        </Card>
      }
      ListFooterComponent={
        allPurchases.data && allPurchases.data.length > 0 ? (
          <View style={{ gap: 8, marginTop: 16 }}>
            <Text className="px-1 text-xs uppercase tracking-wider text-muted">Purchase history</Text>
            {allPurchases.data.map((p) => {
              const part = p.animalPartId ? getAnimalPart(p.animalPartId) : null;
              return (
                <HistoryPurchaseRow
                  key={p.id}
                  onEdit={() => router.push(`/purchase/new?purchaseId=${p.id}` as any)}
                  onDelete={async () => {
                    await deletePurchase(p.id);
                    if (activeId.data) await recomputeStock(activeId.data);
                    void qc.invalidateQueries();
                  }}
                >
                  <Card className="flex-row items-center justify-between">
                    <View className="flex-1 pr-3">
                      <Text className="text-sm font-semibold text-ink">
                        {part ? part.label : "Unspecified"}
                      </Text>
                      <Text className="text-xs text-muted">
                        {format(p.purchasedAt, "EEE, MMM d · HH:mm")}
                      </Text>
                    </View>
                    <Text className="text-base font-semibold text-ink">
                      {(p.grams / 1000).toFixed(2)} kg
                    </Text>
                  </Card>
                </HistoryPurchaseRow>
              );
            })}
          </View>
        ) : null
      }
    />
  );
}

function HistoryPurchaseRow({
  children,
  onEdit,
  onDelete,
}: {
  children: React.ReactNode;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const ref = useRef<SwipeableMethods | null>(null);
  const close = () => ref.current?.close();

  const handleDelete = () => {
    Alert.alert("Delete this purchase?", "It will be removed from history.", [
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
            onPress={() => { close(); onEdit(); }}
            style={{ width: 80, backgroundColor: "#7c3aed", borderRadius: 16, alignItems: "center", justifyContent: "center", marginRight: 8 }}
          >
            <Text style={{ color: "#fff", fontWeight: "600" }}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleDelete}
            style={{ width: 80, backgroundColor: "#dc2626", borderRadius: 16, alignItems: "center", justifyContent: "center" }}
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

function LeftoverBanner({
  leftover,
  totalG,
  onUse,
}: {
  leftover: Targets;
  totalG: number;
  onUse: () => void;
}) {
  return (
    <Card className="gap-3">
      <View className="flex-row items-end justify-between">
        <View className="flex-1">
          <Text className="text-xs uppercase tracking-wider text-muted">
            Leftover from previous batches
          </Text>
          <View className="flex-row items-end gap-2 mt-1">
            <Text className="text-3xl font-bold text-ink">
              {(totalG / 1000).toFixed(2)}
            </Text>
            <Text className="pb-1 text-sm text-muted">kg surplus</Text>
          </View>
        </View>
      </View>
      <View className="gap-1">
        {ROW_ORDER.map((k) => {
          const v = leftover[k];
          if (v <= 0) return null;
          return (
            <View key={k} className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-2">
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: ROW_COLOR[k] }} />
                <Text className="text-sm text-ink">{ROW_LABEL[k]}</Text>
              </View>
              <Text className="text-sm font-medium text-ink">{v} g</Text>
            </View>
          );
        })}
      </View>
      <Button label="Start new plan from leftovers" variant="secondary" onPress={onUse} />
    </Card>
  );
}
