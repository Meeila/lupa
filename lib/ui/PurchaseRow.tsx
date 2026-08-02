import { format } from "date-fns";
import { useRef } from "react";
import { Alert, Text, TouchableOpacity, View } from "react-native";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";

import type { Purchase } from "../db/schema";
import { getAnimalPart } from "../domain/animalParts";
import { Card } from "./Card";
import colors from "./colors";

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
  const ref = useRef<SwipeableMethods | null>(null);
  const close = () => ref.current?.close();
  const part = purchase.animalPartId ? getAnimalPart(purchase.animalPartId) : null;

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
              backgroundColor: colors.dangerBg,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: "600" }}>Delete</Text>
          </TouchableOpacity>
        </View>
      )}
    >
      <Card className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="text-sm font-semibold text-ink">
            {part ? part.label : "Unspecified"}
          </Text>
          <Text className="text-xs text-muted">
            {format(purchase.purchasedAt, "EEE, MMM d · HH:mm")}
          </Text>
        </View>
        <Text className="text-base font-semibold text-ink">
          {(purchase.grams / 1000).toFixed(2)} kg
        </Text>
      </Card>
    </ReanimatedSwipeable>
  );
}
