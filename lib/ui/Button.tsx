import { ActivityIndicator, Text, TouchableOpacity, type TouchableOpacityProps } from "react-native";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";

type Props = Omit<TouchableOpacityProps, "children"> & {
  label: string;
  variant?: Variant;
  loading?: boolean;
  className?: string;
};

const STYLE: Record<Variant, { bg: string; text: string }> = {
  primary: { bg: "bg-brand", text: "text-brand-fg font-semibold" },
  secondary: { bg: "bg-brand-soft", text: "text-brand font-semibold" },
  ghost: { bg: "bg-transparent", text: "text-ink font-medium" },
  danger: { bg: "bg-bad", text: "text-white font-semibold" },
};

export function Button({ label, variant = "primary", loading, className, disabled, ...rest }: Props) {
  const s = STYLE[variant];
  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.8}
      disabled={disabled || loading}
      className={cn(
        "h-12 rounded-full items-center justify-center px-5",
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
    </TouchableOpacity>
  );
}
