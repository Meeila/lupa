import { Text, TouchableOpacity, View } from "react-native";

type Option<T extends string | number> = { label: string; value: T };

type Props<T extends string | number> = {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  className?: string;
};

export function SegmentedControl<T extends string | number>({
  value,
  options,
  onChange,
}: Props<T>) {
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 4,
        borderRadius: 16,
        backgroundColor: "rgba(229,229,229,0.4)",
        padding: 4,
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <TouchableOpacity
            key={String(opt.value)}
            activeOpacity={0.7}
            onPress={() => onChange(opt.value)}
            style={{
              flex: 1,
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 8,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? "#ffffff" : "transparent",
              shadowColor: active ? "#000" : "transparent",
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: active ? 0.05 : 0,
              shadowRadius: 2,
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: active ? "600" : "400",
                color: active ? "#171717" : "#737373",
              }}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
