import { Image } from "expo-image";
import { Text, View } from "react-native";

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
}: {
  uri?: string | null;
  species?: "dog" | "cat";
  size?: Size;
}) {
  const px = SIZE_PX[size];
  const radius = px / 2;

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: px, height: px, borderRadius: radius, backgroundColor: "#e5e5e5" }}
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
        backgroundColor: "#ede9fe",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontSize: EMOJI_FONT_PX[size] }}>{speciesEmoji(species)}</Text>
    </View>
  );
}
