import { ActivityIndicator, Pressable, Text, type PressableProps } from "react-native";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";

type Props = Omit<PressableProps, "children"> & {
  label: string;
  variant?: Variant;
  loading?: boolean;
  className?: string;
};

const STYLE: Record<Variant, { bg: string; text: string }> = {
  primary: { bg: "bg-brand active:bg-brand/90", text: "text-brand-fg font-semibold" },
  secondary: { bg: "bg-brand-soft active:bg-brand-soft/80", text: "text-brand font-semibold" },
  ghost: { bg: "bg-transparent active:bg-border", text: "text-ink font-medium" },
  danger: { bg: "bg-bad active:bg-bad/90", text: "text-white font-semibold" },
};

export function Button({ label, variant = "primary", loading, className, disabled, ...rest }: Props) {
  const s = STYLE[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      className={cn(
        "h-12 rounded-2xl items-center justify-center px-5",
        s.bg,
        (disabled || loading) && "opacity-50",
        className,
      )}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text className={cn("text-base", s.text)}>{label}</Text>
      )}
    </Pressable>
  );
}
