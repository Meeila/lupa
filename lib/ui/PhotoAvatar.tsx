import { Image } from "expo-image";
import { Text, View } from "react-native";
import colors from "./colors";

type Size = "sm" | "md" | "lg" | "xl";

const SIZE_PX: Record<Size, number> = {
  sm: 36,
  md: 48,
  lg: 64,
  xl: 112,
};

const EMOJI_FONT_PX: Record<Size, number> = {
  sm: 20,
  md: 26,
  lg: 36,
  xl: 60,
};

function speciesEmoji(species: "dog" | "cat" | undefined): string {
  return species === "cat" ? "🐱" : "🐶";
}

export function PhotoAvatar({
  uri,
  species,
  size = "md",
  shape = "circle",
}: {
  uri?: string | null;
  species?: "dog" | "cat";
  size?: Size | number;
  shape?: "circle" | "square";
}) {
  const px = typeof size === "number" ? size : SIZE_PX[size];
  const radius = shape === "square" ? 10 : px / 2;
  const border = shape === "square" ? { borderWidth: 1, borderColor: colors.border } : null;

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: px, height: px, borderRadius: radius, backgroundColor: "#ffecd2", ...border }}
        contentFit="cover"
      />
    );
  }

  return (
    <View
      style={{
        width: px,
        height: px,
        borderRadius: radius,
        backgroundColor: colors.brandSoft,
        alignItems: "center",
        justifyContent: "center",
        ...border,
      }}
    >
      <Text style={{ fontSize: typeof size === "number" ? Math.round(px * 0.55) : EMOJI_FONT_PX[size] }}>
        {speciesEmoji(species)}
      </Text>
    </View>
  );
}
