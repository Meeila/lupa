import { Pressable, Text, View } from "react-native";
import { cn } from "./cn";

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
  className,
}: Props<T>) {
  return (
    <View
      className={cn("flex-row gap-1 rounded-2xl bg-border/40 p-1", className)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={String(opt.value)}
            onPress={() => onChange(opt.value)}
            className={cn(
              "flex-1 rounded-xl px-3 py-2 items-center justify-center",
              active && "bg-card shadow-sm",
            )}
          >
            <Text
              className={cn(
                "text-sm",
                active ? "font-semibold text-ink" : "text-muted",
              )}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
