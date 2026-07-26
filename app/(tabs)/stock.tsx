import { router } from "expo-router";
import { useRef } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ActivityIndicator, Alert, FlatList, Text, TouchableOpacity, View } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { deletePurchase, listPurchases } from "../../lib/db/queries/purchases";
import { recomputeStock } from "../../lib/domain/stock";
import {
  listStockUps,
  purchaseTotalsForStockUp,
} from "../../lib/db/queries/stockUp";
import { getAnimalPart } from "../../lib/domain/animalParts";
import { planProgress } from "../../lib/domain/stockUp";
import colors from "../../lib/ui/colors";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePet } from "../../lib/hooks/usePets";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Pill } from "../../lib/ui/Pill";

export default function Stock() {
  const insets = useSafeAreaInsets();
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
      className="bg-bg"
      data={planList}
      keyExtractor={(p) => String(p.id)}
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingHorizontal: 20,
        // Clears the floating tab bar.
        paddingBottom: 120,
        gap: 12,
      }}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <Text style={{ fontSize: 20, fontWeight: "700", color: colors.ink }}>Stock</Text>
          <Button
            label="Plan a stock-up"
            onPress={() => router.push(`/stock-up/new?petId=${pet.data!.id}` as any)}
          />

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
                    backgroundColor: progress?.complete ? colors.good : colors.brand,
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
            style={{ width: 80, backgroundColor: colors.warn, borderRadius: 16, alignItems: "center", justifyContent: "center", marginRight: 8 }}
          >
            <Text style={{ color: "#fff", fontWeight: "600" }}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleDelete}
            style={{ width: 80, backgroundColor: colors.bad, borderRadius: 16, alignItems: "center", justifyContent: "center" }}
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

