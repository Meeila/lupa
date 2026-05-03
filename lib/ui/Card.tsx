import { View, type ViewProps } from "react-native";
import { cn } from "./cn";

type Props = ViewProps & { className?: string };

export function Card({ className, ...rest }: Props) {
  return (
    <View
      {...rest}
      className={cn(
        "bg-card rounded-2xl border border-border p-4 shadow-sm",
        className,
      )}
    />
  );
}
