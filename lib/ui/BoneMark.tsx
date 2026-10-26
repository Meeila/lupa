import { View } from "react-native";

/**
 * The bone from the app's mark, drawn with plain views.
 *
 * The logo is a bar with a circle at each of its corners — no path, no
 * gradient — so it rebuilds exactly in React Native without pulling in an SVG
 * renderer for one shape. The fractions below are `docs/_icon.svg` measured
 * against the bone's own bounding box: a 314x134 bar with r=100 circles at
 * its corners spans 514x334 in all.
 */
const HEIGHT = 334 / 514;
const CIRCLE = 200 / 514;
const BAR_W = 314 / 514;
const BAR_H = 134 / 514;
/** Where the circle centres sit, as a fraction of the whole. */
const CX = 100 / 514;
const CY = 100 / 334;

export function BoneMark({
  size,
  color,
  rotate = "-45deg",
}: {
  /** Width of the whole bone, circles included. */
  size: number;
  color: string;
  rotate?: string;
}) {
  const height = size * HEIGHT;
  const circle = size * CIRCLE;
  const centres = [
    { x: size * CX, y: height * CY },
    { x: size * CX, y: height * (1 - CY) },
    { x: size * (1 - CX), y: height * CY },
    { x: size * (1 - CX), y: height * (1 - CY) },
  ];

  return (
    <View style={{ width: size, height, transform: [{ rotate }] }}>
      <View
        style={{
          position: "absolute",
          left: (size - size * BAR_W) / 2,
          top: (height - size * BAR_H) / 2,
          width: size * BAR_W,
          height: size * BAR_H,
          backgroundColor: color,
        }}
      />
      {centres.map((c, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: c.x - circle / 2,
            top: c.y - circle / 2,
            width: circle,
            height: circle,
            borderRadius: circle / 2,
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}
