import { router } from "expo-router";
import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { formatDate } from "../../lib/i18n/dates";
import { formatKg } from "../../lib/i18n/numbers";
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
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
import colors from "../../lib/ui/colors";
import { useTranslation } from "react-i18next";
import { useActivePetId } from "../../lib/hooks/useActivePet";
import { usePausedDays } from "../../lib/hooks/usePausedDays";
import { usePet } from "../../lib/hooks/usePets";
import type { PausedDays } from "../../lib/domain/pauses";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { Pill } from "../../lib/ui/Pill";
import { SegmentedControl } from "../../lib/ui/SegmentedControl";

type Tab = "active" | "archived";

export default function Stock() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const activeId = useActivePetId();
  const pet = usePet(activeId.data ?? null);
  const [tab, setTab] = useState<Tab>("active");

  // Archived plans are wanted here, so ask for them and split by hand — a plan
  // counts as archived once it's been archived or its last day has passed.
  const plans = useQuery({
    queryKey: ["stock-ups", activeId.data],
    queryFn: () =>
      activeId.data ? listStockUps(activeId.data, { includeArchived: true }) : [],
    enabled: activeId.data != null,
  });

  // A plan put on hold runs past its original last day, and is not over until then.
  const paused = usePausedDays(activeId.data ?? null);
  const planList = plans.data ?? [];
  const shown = planList.filter((p) => isPlanArchived(p, new Date(), paused) === (tab === "archived"));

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
          paused={paused}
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
  paused,
}: {
  plan: StockUpPlan;
  totals: StockUpTotals | undefined;
  archived: boolean;
  paused: PausedDays;
}) {
  const { t } = useTranslation();
  const progress = totals ? planProgress(plan, totals) : null;
  const range = plan.startedAt ? planRange(plan.startedAt, plan.targetDays, paused) : null;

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
  );
}
