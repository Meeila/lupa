import { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import type { Breakdown } from "../domain/barf";

const ORDER: (keyof Breakdown)[] = ["muscle", "bone", "organs", "liver", "fruits", "veg"];
const LABELS: Record<keyof Breakdown, string> = {
  muscle: "Muscle meat",
  bone: "Bones",
  organs: "Organs (other)",
  liver: "Liver",
  fruits: "Fruits",
  veg: "Vegetables",
};
const COLORS: Record<keyof Breakdown, string> = {
  muscle: "#7c3aed",
  bone: "#a3a3a3",
  organs: "#d97706",
  liver: "#dc2626",
  fruits: "#ec4899",
  veg: "#16a34a",
};

type Props = {
  value: Breakdown;
  defaults: Breakdown;
  dailyGrams: number;
  /** Called when the user adjusts a row. */
  onChange: (next: Breakdown) => void;
  /** Step in fraction units, e.g. 0.01 = 1%. */
  step?: number;
};

function clamp(v: number) {
  return Math.min(1, Math.max(0, v));
}

function sumOf(b: Breakdown): number {
  return b.muscle + b.bone + b.organs + b.liver + b.fruits + b.veg;
}

function equalEnough(a: Breakdown, b: Breakdown): boolean {
  for (const k of ORDER) {
    if (Math.abs(a[k] - b[k]) > 0.001) return false;
  }
  return true;
}

export function RecipeEditor({ value, defaults, dailyGrams, onChange, step = 0.01 }: Props) {
  const [local, setLocal] = useState<Breakdown>(value);

  // Reset local state when the parent value changes (e.g. after Reset).
  useEffect(() => {
    setLocal(value);
  }, [value]);

  const bump = (key: keyof Breakdown, delta: number) => {
    const next = { ...local, [key]: clamp(Math.round((local[key] + delta) * 1000) / 1000) };
    setLocal(next);
    onChange(next);
  };

  const reset = () => {
    setLocal(defaults);
    onChange(defaults);
  };

  const sum = sumOf(local);
  const sumPct = sum * 100;
  const sumOk = Math.abs(sum - 1) < 0.005;
  const isCustom = !equalEnough(local, defaults);

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontSize: 13, color: "#737373" }}>
          Total {sumPct.toFixed(0)}%
        </Text>
        <Text
          style={{
            fontSize: 12,
            fontWeight: "600",
            color: sumOk ? "#16a34a" : "#d97706",
          }}
        >
          {sumOk ? "✓ Balanced" : `Off by ${(sumPct - 100).toFixed(0)}%`}
        </Text>
      </View>

      <View style={{ height: 6, flexDirection: "row", borderRadius: 6, overflow: "hidden", backgroundColor: "#e5e5e5" }}>
        {ORDER.map((k) =>
          local[k] > 0 ? (
            <View key={k} style={{ flex: local[k], backgroundColor: COLORS[k] }} />
          ) : null,
        )}
      </View>

      <View style={{ gap: 10 }}>
        {ORDER.map((k) => {
          const fraction = local[k];
          const pct = Math.round(fraction * 100);
          const grams = Math.round(dailyGrams * fraction);
          return (
            <View
              key={k}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 6,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS[k] }} />
                <Text style={{ fontSize: 14, color: "#171717" }}>{LABELS[k]}</Text>
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ fontSize: 12, color: "#737373", minWidth: 64, textAlign: "right" }}>
                  {grams} g
                </Text>
                <Stepper
                  value={pct}
                  onMinus={() => bump(k, -step)}
                  onPlus={() => bump(k, step)}
                />
              </View>
            </View>
          );
        })}
      </View>

      {isCustom && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={reset}
          style={{ alignSelf: "flex-end", paddingVertical: 4, paddingHorizontal: 8 }}
        >
          <Text style={{ fontSize: 12, fontWeight: "600", color: "#7c3aed" }}>Reset to recommended</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function Stepper({
  value,
  onMinus,
  onPlus,
}: {
  value: number;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderWidth: 1,
        borderColor: "#e5e5e5",
        borderRadius: 999,
        backgroundColor: "#ffffff",
      }}
    >
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onMinus}
        disabled={value <= 0}
        style={{
          width: 32,
          height: 32,
          alignItems: "center",
          justifyContent: "center",
          opacity: value <= 0 ? 0.35 : 1,
        }}
      >
        <Text style={{ fontSize: 18, color: "#171717" }}>−</Text>
      </TouchableOpacity>
      <Text
        style={{
          minWidth: 48,
          textAlign: "center",
          fontSize: 14,
          fontWeight: "600",
          color: "#171717",
        }}
      >
        {value}%
      </Text>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPlus}
        disabled={value >= 100}
        style={{
          width: 32,
          height: 32,
          alignItems: "center",
          justifyContent: "center",
          opacity: value >= 100 ? 0.35 : 1,
        }}
      >
        <Text style={{ fontSize: 18, color: "#171717" }}>+</Text>
      </TouchableOpacity>
    </View>
  );
}
