import { Text, View } from "react-native";
import { cn } from "./cn";

type Tone = "neutral" | "good" | "warn" | "bad" | "brand";

const TONE: Record<Tone, string> = {
  neutral: "bg-border/50 text-ink",
  good: "bg-good/10 text-good",
  warn: "bg-warn/10 text-warn",
  bad: "bg-bad/10 text-bad",
  brand: "bg-brand-soft text-brand",
};

export function Pill({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  return (
    <View className={cn("self-start rounded-full px-3 py-1", TONE[tone])}>
      <Text className={cn("text-xs font-semibold", TONE[tone])}>{label}</Text>
    </View>
  );
}
