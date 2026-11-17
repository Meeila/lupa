import { FontAwesome6 } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import {
  dayFromKey,
  dayKeysFrom,
  MAX_PAUSE_DAYS,
  pausedStretch,
  type PausedDays,
} from "../domain/pauses";
import { formatDate } from "../i18n/dates";
import { Button } from "./Button";
import colors from "./colors";

/** Lengths worth one tap: a day off, a long weekend, a week or a fortnight away. */
const QUICK_LENGTHS = [1, 3, 7, 14];

/**
 * What a tap on a calendar day opens: put the diet on hold from that day, or —
 * if the day is already on hold — take it back.
 *
 * A sheet rather than a full screen, because the calendar it acts on should
 * stay in view behind it.
 */
export function PauseSheet({
  day,
  petName,
  paused,
  onPause,
  onResume,
  onClose,
}: {
  /** The tapped day as "2026-11-21", or null while the sheet is closed. */
  day: string | null;
  petName: string;
  paused: PausedDays;
  onPause: (days: string[]) => Promise<void>;
  onResume: (days: string[]) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);

  // Each opening starts from a single day, whatever was dialled in last time.
  useEffect(() => {
    if (day) setCount(1);
  }, [day]);

  const stretch = day ? pausedStretch(day, paused) : [];
  const isPaused = stretch.length > 0;
  const first = day ? dayFromKey(day) : null;
  const picked = first ? dayKeysFrom(first, count) : [];

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={day != null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel={t("common.cancel")}
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(65, 6, 0, 0.35)" }}
      />
      <View
        style={{
          backgroundColor: colors.bg,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          paddingHorizontal: 20,
          paddingTop: 20,
          paddingBottom: insets.bottom + 20,
          gap: 16,
          // Sits over the dimmed backdrop instead of pushing it up.
          marginTop: -24,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: colors.brandSoft,
            }}
          >
            <FontAwesome6 name={isPaused ? "play" : "pause"} size={13} color={colors.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.ink }}>{t("pause.title")}</Text>
            {first && (
              <Text style={{ fontSize: 14, color: colors.muted }}>
                {formatDate(first, "weekdayDayMonth")}
              </Text>
            )}
          </View>
        </View>

        {isPaused ? (
          <>
            <Text style={{ fontSize: 15, lineHeight: 21, color: colors.ink }}>
              {stretch.length === 1
                ? t("pause.pausedOne")
                : t("pause.pausedRange", {
                    count: stretch.length,
                    from: formatDate(dayFromKey(stretch[0]), "weekdayDayMonth"),
                    to: formatDate(dayFromKey(stretch[stretch.length - 1]), "weekdayDayMonth"),
                  })}
            </Text>
            <View style={{ gap: 10 }}>
              <Button
                label={stretch.length === 1 ? t("pause.resumeDay") : t("pause.resumeAll")}
                loading={busy}
                onPress={() => run(() => onResume(stretch))}
              />
              {stretch.length > 1 && (
                <Button
                  variant="secondary"
                  label={t("pause.resumeDay")}
                  disabled={busy}
                  onPress={() => run(() => onResume([day!]))}
                />
              )}
              <Button variant="ghost" label={t("common.cancel")} disabled={busy} onPress={onClose} />
            </View>
          </>
        ) : (
          <>
            <Text style={{ fontSize: 15, lineHeight: 21, color: colors.ink }}>
              {t("pause.explain", { name: petName })}
            </Text>

            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.muted }}>{t("pause.days")}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Step
                  label="−"
                  a11y={t("pause.fewerDays")}
                  disabled={count <= 1}
                  onPress={() => setCount((c) => Math.max(1, c - 1))}
                />
                <Text
                  style={{
                    minWidth: 44,
                    textAlign: "center",
                    fontSize: 22,
                    fontWeight: "700",
                    color: colors.ink,
                  }}
                >
                  {count}
                </Text>
                <Step
                  label="+"
                  a11y={t("pause.moreDays")}
                  disabled={count >= MAX_PAUSE_DAYS}
                  onPress={() => setCount((c) => Math.min(MAX_PAUSE_DAYS, c + 1))}
                />
                <View style={{ flex: 1, flexDirection: "row", justifyContent: "flex-end", gap: 6 }}>
                  {QUICK_LENGTHS.map((n) => (
                    <TouchableOpacity
                      key={n}
                      accessibilityRole="button"
                      accessibilityLabel={t("pause.confirm", { count: n })}
                      activeOpacity={0.7}
                      onPress={() => setCount(n)}
                      style={{
                        minWidth: 38,
                        height: 34,
                        borderRadius: 17,
                        paddingHorizontal: 10,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: 1,
                        borderColor: count === n ? colors.brand : colors.border,
                        backgroundColor: count === n ? colors.brandSoft : colors.card,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: "600", color: count === n ? colors.brand : colors.ink }}>
                        {n}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              {first && count > 1 && (
                <Text style={{ fontSize: 13, color: colors.muted }}>
                  {formatDate(first, "weekdayDayMonth")} →{" "}
                  {formatDate(dayFromKey(picked[picked.length - 1]), "weekdayDayMonth")}
                </Text>
              )}
            </View>

            <View style={{ gap: 10 }}>
              <Button
                label={t("pause.confirm", { count })}
                loading={busy}
                onPress={() => run(() => onPause(picked))}
              />
              <Button variant="ghost" label={t("common.cancel")} disabled={busy} onPress={onClose} />
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

function Step({
  label,
  a11y,
  disabled,
  onPress,
}: {
  label: string;
  a11y: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={a11y}
      activeOpacity={0.7}
      disabled={disabled}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: colors.card,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text style={{ fontSize: 20, fontWeight: "600", color: colors.brand }}>{label}</Text>
    </TouchableOpacity>
  );
}
