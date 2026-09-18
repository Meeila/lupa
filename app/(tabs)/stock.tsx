import { router } from "expo-router";
import { useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDate } from "../../lib/i18n/dates";
import { formatKg } from "../../lib/i18n/numbers";
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { deletePurchase } from "../../lib/db/queries/purchases";
import { recomputeStock } from "../../lib/domain/stock";
import {
  getStockUpPurchases,
  listStockUps,
  purchaseTotalsForStockUp,
} from "../../lib/db/queries/stockUp";
import type { StockUpPlan } from "../../lib/db/schema";
import {
  isPlanArchived,
  planProgress,
  planRange,
  type StockUpTotals,
} from "../../lib/domain/stockUp";
import { recomputeStockUpStatus } from "../../lib/domain/recomputeStockUpStatus";
import colors from "../../lib/ui/colors";
import { useTranslation } from "react-i18next";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePet } from "../../lib/hooks/usePets";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Pill } from "../../lib/ui/Pill";
import { PurchaseRow } from "../../lib/ui/PurchaseRow";
import { SegmentedControl } from "../../lib/ui/SegmentedControl";

type Tab = "active" | "archived";

export default function Stock() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const activeId = useActivePetId();
  const pet = usePet(activeId.data ?? null);
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("active");

  // Archived plans are wanted here, so ask for them and split by hand — a plan
  // counts as archived once it's been archived or its last day has passed.
  const plans = useQuery({
    queryKey: ["stock-ups", activeId.data],
    queryFn: () =>
      activeId.data ? listStockUps(activeId.data, { includeArchived: true }) : [],
    enabled: activeId.data != null,
  });

  const planList = plans.data ?? [];
  const shown = planList.filter((p) => isPlanArchived(p) === (tab === "archived"));

  const planTotalsQueries = useQueries({
    queries: shown.map((p) => ({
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

  return (
    <FlatList
      className="bg-bg"
      data={shown}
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
          <Text style={{ fontSize: 20, fontWeight: "700", color: colors.ink }}>{t("stock.title")}</Text>
          {tab === "active" && (
            <Button
              label={t("stock.planStockUp")}
              onPress={() => router.push(`/stock-up/new?petId=${pet.data!.id}` as any)}
            />
          )}
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { label: t("stock.active"), value: "active" },
              { label: t("stock.archived"), value: "archived" },
            ]}
          />
        </View>
      }
      renderItem={({ item, index }) => (
        <PlanCard
          plan={item}
          totals={planTotalsQueries[index]?.data}
          archived={tab === "archived"}
          onDeletePurchase={async (purchaseId) => {
            await deletePurchase(purchaseId);
            await recomputeStockUpStatus(item);
            if (activeId.data) await recomputeStock(activeId.data);
            void qc.invalidateQueries();
          }}
        />
      )}
      ListEmptyComponent={
        <Card>
          <Text className="text-sm text-muted">
            {tab === "archived" ? t("stock.emptyArchived") : t("stock.emptyActive")}
          </Text>
        </Card>
      }
    />
  );
}

function PlanCard({
  plan,
  totals,
  archived,
  onDeletePurchase,
}: {
  plan: StockUpPlan;
  totals: StockUpTotals | undefined;
  archived: boolean;
  onDeletePurchase: (purchaseId: number) => Promise<void>;
}) {
  const { t } = useTranslation();
  const progress = totals ? planProgress(plan, totals) : null;
  const range = plan.startedAt ? planRange(plan.startedAt, plan.targetDays) : null;

  const totalTarget =
    plan.targetMuscleG +
    plan.targetBoneG +
    plan.targetOrgansG +
    plan.targetLiverG +
    plan.targetVegG +
    plan.targetFruitsG;
  const totalCurrent = totals
    ? totals.muscleG + totals.boneG + totals.organsG + totals.liverG + totals.vegG + totals.fruitsG
    : 0;
  const pct = totalTarget > 0 ? Math.min(1, totalCurrent / totalTarget) : 0;

  return (
    <View style={{ gap: 8 }}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => router.push(`/stock-up/${plan.id}` as any)}
      >
        <Card className="gap-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-ink">
              {t("stock.planTitle", { count: plan.targetDays })}
            </Text>
            {progress?.complete && <Pill label={t("stock.complete")} tone="good" />}
            {archived && <Pill label={t("stock.archived")} tone="neutral" />}
          </View>
          <Text className="text-xs text-muted">
            {range
              ? `${formatDate(range.from, "dayMonth")} → ${formatDate(range.to, "dayMonth")}`
              : t("stock.createdOn", { date: formatDate(plan.createdAt, "dayMonth") })}{" "}
            · {t("stock.targetKg", { kg: formatKg(totalTarget) })}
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
            {t("stock.progressKg", {
              current: formatKg(totalCurrent),
              target: formatKg(totalTarget),
            })}
          </Text>
        </Card>
      </TouchableOpacity>

      {archived && <PlanPurchases planId={plan.id} onDelete={onDeletePurchase} />}
    </View>
  );
}

/** An archived plan keeps its receipts, so the history lives with the plan it belongs to. */
function PlanPurchases({
  planId,
  onDelete,
}: {
  planId: number;
  onDelete: (purchaseId: number) => Promise<void>;
}) {
  const purchases = useQuery({
    queryKey: ["stock-up-purchases", planId],
    queryFn: () => getStockUpPurchases(planId),
  });

  if (!purchases.data?.length) return null;

  return (
    <View style={{ gap: 8, paddingLeft: 12 }}>
      {purchases.data.map((p) => (
        <PurchaseRow
          key={p.id}
          purchase={p}
          onEdit={() => router.push(`/purchase/new?purchaseId=${p.id}` as any)}
          onDelete={() => onDelete(p.id)}
        />
      ))}
    </View>
  );
}
