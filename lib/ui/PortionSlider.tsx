import { useEffect, useRef, useState } from "react";
import { PanResponder, Text, View } from "react-native";
import colors from "./colors";
import { useTranslation } from "react-i18next";
import { formatNumber } from "../i18n/numbers";

type Props = {
  value: number;
  min: number;
  max: number;
  recommendedMin: number;
  recommendedMax: number;
  /** snap step in percent units, e.g. 0.0025 = 0.25% increments */
  step?: number;
  onChange: (v: number) => void;
  onCommit?: (v: number) => void;
  unitLabel?: string;
};

const THUMB = 28;
const TRACK_HEIGHT = 10;
const HIT_HEIGHT = 44;

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function snap(v: number, step: number) {
  return Math.round(v / step) * step;
}

export function PortionSlider({
  value,
  min,
  max,
  recommendedMin,
  recommendedMax,
  step = 0.0025,
  onChange,
  onCommit,
  unitLabel,
}: Props) {
  const { t } = useTranslation();
  const [trackWidth, setTrackWidth] = useState(0);

  // Refs hold the *live* values so the PanResponder (created once) reads
  // current data instead of stale closure captures.
  const trackWidthRef = useRef(0);
  const onChangeRef = useRef(onChange);
  const onCommitRef = useRef(onCommit);
  const valueRef = useRef(value);
  const rangeRef = useRef({ min, max, step });

  trackWidthRef.current = trackWidth;
  onChangeRef.current = onChange;
  onCommitRef.current = onCommit;
  valueRef.current = value;
  rangeRef.current = { min, max, step };

  const valueFor = (x: number) => {
    const w = trackWidthRef.current;
    const { min: lo, max: hi, step: s } = rangeRef.current;
    if (w <= 0) return lo;
    const ratio = clamp(x / w, 0, 1);
    return snap(lo + ratio * (hi - lo), s);
  };

  const handleAt = (x: number) => {
    const { min: lo, max: hi } = rangeRef.current;
    const next = clamp(valueFor(x), lo, hi);
    valueRef.current = next;
    onChangeRef.current(next);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => handleAt(e.nativeEvent.locationX),
      onPanResponderMove: (e) => handleAt(e.nativeEvent.locationX),
      onPanResponderRelease: () => onCommitRef.current?.(valueRef.current),
      onPanResponderTerminate: () => onCommitRef.current?.(valueRef.current),
    }),
  ).current;

  const positionFor = (v: number) => {
    if (trackWidth <= 0) return 0;
    return ((v - min) / (max - min)) * trackWidth;
  };

  const bandLeft = positionFor(Math.max(min, recommendedMin));
  const bandRight = positionFor(Math.min(max, recommendedMax));
  const bandWidth = Math.max(0, bandRight - bandLeft);
  const thumbCenter = positionFor(clamp(value, min, max));

  const inBand = value >= recommendedMin && value <= recommendedMax;
  const pctLabel = formatNumber(value * 100, 1) + "%";

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
        <Text style={{ fontSize: 28, fontWeight: "700", color: colors.ink }}>{pctLabel}</Text>
        <Text style={{ fontSize: 13, color: colors.muted }}>
          {unitLabel ?? t("recipe.percentOfBodyweight")}
        </Text>
      </View>
      <Text
        style={{
          fontSize: 12,
          fontWeight: "600",
          color: inBand ? colors.good : colors.warn,
        }}
      >
        {inBand ? t("recipe.inRange") : t("recipe.outOfRange")}
      </Text>

      <View
        style={{
          height: HIT_HEIGHT,
          justifyContent: "center",
        }}
        onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
        {...panResponder.panHandlers}
      >
        <View
          style={{
            height: TRACK_HEIGHT,
            borderRadius: 999,
            backgroundColor: "#ffecd2",
          }}
        />
        {bandWidth > 0 && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: bandLeft,
              width: bandWidth,
              height: TRACK_HEIGHT,
              top: HIT_HEIGHT / 2 - TRACK_HEIGHT / 2,
              borderRadius: 999,
              backgroundColor: colors.brand,
              opacity: 0.65,
            }}
          />
        )}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: thumbCenter - THUMB / 2,
            top: HIT_HEIGHT / 2 - THUMB / 2,
            width: THUMB,
            height: THUMB,
            borderRadius: THUMB / 2,
            backgroundColor: "#ffffff",
            borderWidth: 2.5,
            borderColor: inBand ? colors.brand : colors.warn,
            shadowColor: "#000",
            shadowOpacity: 0.15,
            shadowRadius: 4,
            shadowOffset: { width: 0, height: 2 },
            elevation: 3,
          }}
        />
      </View>

      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 11, color: colors.muted }}>{formatNumber(min * 100, 1)}%</Text>
        <Text style={{ fontSize: 11, color: colors.brand, fontWeight: "600" }}>
          {t("recipe.recommendedRange", {
            min: formatNumber(recommendedMin * 100, 1),
            max: formatNumber(recommendedMax * 100, 1),
          })}
        </Text>
        <Text style={{ fontSize: 11, color: colors.muted }}>{formatNumber(max * 100, 1)}%</Text>
      </View>
    </View>
  );
}
