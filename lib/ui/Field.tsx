import type { ReactNode } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { cn } from "./cn";

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

export function Field({ label, hint, error, children }: FieldProps) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-ink">{label}</Text>
      {children}
      {error ? (
        <Text className="text-xs text-bad">{error}</Text>
      ) : hint ? (
        <Text className="text-xs text-muted">{hint}</Text>
      ) : null}
    </View>
  );
}

type InputProps = TextInputProps & { error?: boolean };

export function Input({ className, error, style, multiline, ...rest }: InputProps) {
  return (
    <TextInput
      className={cn(
        "h-12 rounded-2xl border border-border bg-card px-4 text-ink",
        error && "border-bad",
        className,
      )}
      placeholderTextColor="#c99f78"
      multiline={multiline}
      textAlignVertical="center"
      style={[
        // No lineHeight: on iOS a lineHeight on TextInput breaks vertical centering.
        { fontSize: 16, paddingVertical: 0, includeFontPadding: false },
        multiline ? { textAlignVertical: "top", paddingVertical: 10 } : null,
        style,
      ]}
      {...rest}
    />
  );
}
