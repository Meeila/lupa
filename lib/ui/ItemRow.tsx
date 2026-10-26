import { FontAwesome6 } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Card } from "./Card";
import { Input } from "./Field";
import colors from "./colors";

/**
 * One line of shopping: what it is, how much of it, and a way to drop it.
 *
 * Used both for a purchase being entered and for one already saved, so the
 * same gesture corrects a mis-scanned cut wherever it is shown. The product
 * reads as a control rather than a label — a row you can fix has to look like
 * one, which a swipe-to-edit never did.
 */
export function ItemRow({
  label,
  note,
  placeholder,
  gramsText,
  onPickProduct,
  onChangeWeight,
  onFinishWeight,
  onRemove,
  children,
}: {
  /** The product's name, or null when none is chosen yet. */
  label: string | null;
  note?: string;
  placeholder: string;
  gramsText: string;
  onPickProduct: () => void;
  onChangeWeight: (value: string) => void;
  /** Called when the field is done being edited, for rows that save as you go. */
  onFinishWeight?: () => void;
  /** Absent on a row that holds nothing yet — there is nothing to remove. */
  onRemove?: () => void;
  /** Allergy tags, scan warnings, anything the row needs to say underneath. */
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <Card className="gap-2">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onPickProduct}
          accessibilityRole="button"
          accessibilityLabel={label ?? placeholder}
          style={{
            flex: 1,
            height: 48,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 16,
            backgroundColor: colors.card,
            paddingHorizontal: 12,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{ fontSize: 15, fontWeight: "600", color: label ? colors.ink : colors.muted }}
            >
              {label ?? placeholder}
            </Text>
            {note ? (
              <Text numberOfLines={1} style={{ fontSize: 11, color: colors.muted }}>
                {note}
              </Text>
            ) : null}
          </View>
          <FontAwesome6 name="chevron-down" size={12} color={colors.muted} />
        </TouchableOpacity>

        <View style={{ width: 96 }}>
          <Input
            value={gramsText}
            onChangeText={onChangeWeight}
            onBlur={onFinishWeight}
            keyboardType="decimal-pad"
            placeholder={t("scanBatch.weightPlaceholder")}
            accessibilityLabel={t("scanBatch.weightLabel")}
          />
        </View>

        {onRemove ? (
          <TouchableOpacity
            accessibilityLabel={t("scanBatch.removeRow")}
            onPress={onRemove}
            hitSlop={8}
            style={{ width: 16, alignItems: "center" }}
          >
            <FontAwesome6 name="xmark" size={15} color={colors.muted} />
          </TouchableOpacity>
        ) : (
          // Keeps the fields aligned with the rows that do have the control.
          <View style={{ width: 16 }} />
        )}
      </View>
      {children}
    </Card>
  );
}
