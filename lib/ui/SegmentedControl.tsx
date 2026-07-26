import { Text, TouchableOpacity, View } from "react-native";
import colors from "./colors";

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
        borderRadius: 50,
        backgroundColor: "#fff4e6",
        padding: 2,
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
              borderRadius: 100,
              paddingHorizontal: 12,
              paddingVertical: 8,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? colors.bg : "transparent",
              borderWidth: 1,
              borderColor: active ? colors.border : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: active ? "600" : "400",
                color: active ? colors.ink : colors.muted,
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
