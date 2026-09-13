import { Text, TouchableOpacity, View } from "react-native";

import colors from "./colors";

type Option<T extends string> = {
  label: string;
  value: T;
  /** One line saying what the option actually means, when the label can't. */
  description?: string;
};

type Props<T extends string> = {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
};

/**
 * Vertical single-choice list.
 *
 * SegmentedControl puts options side by side, which only works while the
 * labels are short — "Umiarkowanie aktywny" wrapped to two lines and became
 * unreadable on a small phone. This has room for a label and an explanation,
 * so options that need defining can carry one.
 */
export function RadioGroup<T extends string>({ value, options, onChange }: Props<T>) {
  return (
    <View style={{ gap: 8 }}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <TouchableOpacity
            key={opt.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            activeOpacity={0.7}
            onPress={() => onChange(opt.value)}
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 12,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: selected ? colors.brand : colors.border,
              backgroundColor: selected ? colors.brandSoft : colors.card,
              paddingHorizontal: 16,
              paddingVertical: 14,
            }}
          >
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 2,
                borderColor: selected ? colors.brand : colors.border,
                alignItems: "center",
                justifyContent: "center",
                marginTop: 1,
              }}
            >
              {selected && (
                <View
                  style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: colors.brand }}
                />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: selected ? "700" : "500",
                  color: colors.ink,
                }}
              >
                {opt.label}
              </Text>
              {opt.description ? (
                <Text style={{ fontSize: 13, color: colors.muted, marginTop: 2 }}>
                  {opt.description}
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
