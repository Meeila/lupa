import { formatDate } from "../i18n/dates";
import { formatKg } from "../i18n/numbers";
import { useRef } from "react";
import { Alert, Text, TouchableOpacity, View } from "react-native";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";

import type { Purchase } from "../db/schema";
import { getAnimalPart } from "../domain/animalParts";
import { partText } from "../i18n/catalogue";
import { Card } from "./Card";
import colors from "./colors";
import { useTranslation } from "react-i18next";

/**
 * One logged purchase, swipe-left for Edit and Delete. Used wherever purchases
 * are listed so the row, its actions and its confirm copy stay identical.
 */
export function PurchaseRow({
  purchase,
  onEdit,
  onDelete,
}: {
  purchase: Purchase;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const ref = useRef<SwipeableMethods | null>(null);
  const close = () => ref.current?.close();
  const part = purchase.animalPartId ? getAnimalPart(purchase.animalPartId) : null;
  const partName = part ? partText(part, i18n.language).label : null;

  const handleDelete = () => {
    Alert.alert(t("purchaseRow.deleteTitle"), t("purchaseRow.deleteBody"), [
      { text: t("common.cancel"), style: "cancel", onPress: close },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: async () => {
          try {
            await onDelete();
          } catch (e: any) {
            Alert.alert(t("purchaseRow.deleteFailed"), e?.message ?? t("common.tryAgain"));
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
            <Text style={{ color: "#fff", fontWeight: "600" }}>{t("common.edit")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleDelete}
            style={{
              width: 80,
              backgroundColor: colors.dangerBg,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: "600" }}>{t("common.delete")}</Text>
          </TouchableOpacity>
        </View>
      )}
    >
      <Card className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="text-sm font-semibold text-ink">
            {partName ?? t("purchaseRow.unspecified")}
          </Text>
          <Text className="text-xs text-muted">
            {formatDate(purchase.purchasedAt, "weekdayDayMonthTime")}
          </Text>
        </View>
        <Text className="text-base font-semibold text-ink">
          {formatKg(purchase.grams)} kg
        </Text>
      </Card>
    </ReanimatedSwipeable>
  );
}
