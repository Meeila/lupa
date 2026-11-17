import { FontAwesome6 } from "@expo/vector-icons";
import { addDays, differenceInCalendarDays, format } from "date-fns";

import { formatDate } from "../i18n/dates";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar, type DateData } from "react-native-calendars";

import { BoneMark } from "./BoneMark";
import colors from "./colors";

export type DayKind = "stocked" | "selected" | "planned" | "paused";

export type DayMark = {
  kind?: DayKind;
  /** The colour a "selected" tile is filled with. */
  color?: string;
  /** Today keeps its ring whatever else it carries. */
  today?: boolean;
};

export type Marked = Record<string, DayMark>;

export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function eachDay(from: Date, to: Date, apply: (iso: string) => void) {
  const span = Math.min(differenceInCalendarDays(to, from), 365);
  for (let i = 0; i <= span; i++) apply(toISODate(addDays(from, i)));
}

/** Days the food on hand actually covers — drawn as bones. */
export function markStocked(from: Date, to: Date, into: Marked = {}): Marked {
  eachDay(from, to, (iso) => {
    into[iso] = { ...into[iso], kind: "stocked" };
  });
  return into;
}

/** A solid tile: the stretch being picked in the plan calendar. */
export function markRange(from: Date, to: Date, color: string, into: Marked = {}): Marked {
  eachDay(from, to, (iso) => {
    into[iso] = { ...into[iso], kind: "selected", color };
  });
  return into;
}

/**
 * Outlines a stretch of days without filling them: the plan is for these days,
 * but the food has not been bought yet.
 */
export function markRangeOutline(from: Date, to: Date, _color: string, into: Marked = {}): Marked {
  eachDay(from, to, (iso) => {
    into[iso] = { ...into[iso], kind: into[iso]?.kind ?? "planned" };
  });
  return into;
}

/** Bones on the days the food will be eaten — a list, because a pause leaves gaps in it. */
export function markStockedDays(days: Date[], into: Marked = {}): Marked {
  for (const day of days) {
    const iso = toISODate(day);
    into[iso] = { ...into[iso], kind: "stocked" };
  }
  return into;
}

/** Outlines on the days a plan is for but that nothing has been bought for yet. */
export function markPlannedDays(days: Date[], into: Marked = {}): Marked {
  for (const day of days) {
    const iso = toISODate(day);
    into[iso] = { ...into[iso], kind: into[iso]?.kind ?? "planned" };
  }
  return into;
}

/** Days the diet is on hold. Marked last: a paused day is nothing else. */
export function markPaused(days: Iterable<string>, into: Marked = {}): Marked {
  for (const iso of days) into[iso] = { ...into[iso], kind: "paused" };
  return into;
}

/** Today's ring, kept whatever fill the day already has. */
export function markOutline(into: Marked, day: Date, _color: string): Marked {
  const iso = toISODate(day);
  into[iso] = { ...into[iso], today: true };
  return into;
}

/**
 * The app's one calendar. Read-only on Today, tappable when picking a plan's
 * days — both get the same panel, header and day styling from here.
 */
export function PlanCalendar({
  markedDates,
  onDayPress,
  minDate,
  initialDate,
}: {
  markedDates: Marked;
  onDayPress?: (day: DateData) => void;
  minDate?: string;
  initialDate?: string;
}) {
  return (
    <View style={{ borderRadius: 10, overflow: "hidden", backgroundColor: colors.card }}>
      <Calendar
        initialDate={initialDate}
        minDate={minDate}
        enableSwipeMonths
        markingType="custom"
        markedDates={markedDates as any}
        onDayPress={onDayPress}
        dayComponent={(props: any) => (
          <DayCell
            day={props.date}
            state={props.state}
            mark={(props.marking ?? {}) as DayMark}
            onPress={onDayPress}
          />
        )}
        disableAllTouchEventsForDisabledDays
        // No flex here: the header sits between the two arrows in a
        // space-between row, and stretching it pushes the right arrow past the
        // panel edge, where the wrapper's overflow:hidden clips it away.
        renderHeader={(date: any) => (
          <View style={{ alignItems: "flex-start" }}>
            <Text style={{ fontSize: 17, fontWeight: "600", color: colors.ink }}>
              {formatDate(new Date(date), "monthYear")}
            </Text>
          </View>
        )}
        theme={{
          backgroundColor: "transparent",
          calendarBackground: "transparent",
          todayTextColor: colors.ink,
          dayTextColor: colors.ink,
          textDisabledColor: "#e0c39f",
          arrowColor: colors.brand,
          textSectionTitleColor: colors.muted,
          monthTextColor: colors.ink,
          textMonthFontWeight: "600",
          textDayFontSize: 18,
          textMonthFontSize: 17,
          textDayHeaderFontSize: 13,
          textDayHeaderFontWeight: "600",
        }}
      />
    </View>
  );
}

/** A day of stock reads as a bone, tipped like the one in the app's mark. */
const BONE_TINT = "#ffc79e";

/**
 * One day in the grid.
 *
 * Drawn by hand because the library can only style a container and its text,
 * and a day of food is an icon rather than a coloured box.
 */
function DayCell({
  day,
  state,
  mark,
  onPress,
}: {
  day?: { dateString: string; day: number };
  state?: string;
  mark: DayMark;
  onPress?: (day: DateData) => void;
}) {
  if (!day) return <View style={{ width: 38, height: 38 }} />;
  const disabled = state === "disabled";
  const stocked = mark.kind === "stocked";
  const selected = mark.kind === "selected";
  const planned = mark.kind === "planned";
  const paused = mark.kind === "paused";

  return (
    <Pressable
      disabled={disabled || !onPress}
      onPress={() => onPress?.(day as DateData)}
      style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}
    >
      {stocked && (
        // Absolutely positioned without a size, this sat in the cell's corner;
        // filling the cell is what centres the bone under the number.
        <View
          style={[
            StyleSheet.absoluteFillObject,
            { alignItems: "center", justifyContent: "center" },
          ]}
        >
          <BoneMark size={36} color={BONE_TINT} />
        </View>
      )}
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: selected ? (mark.color ?? colors.brand) : paused ? colors.brandSoft : "transparent",
          borderWidth: mark.today || planned ? 1 : 0,
          borderColor: mark.today ? colors.warn : colors.border,
        }}
      >
        <Text
          style={{
            fontSize: 18,
            fontWeight: stocked || selected ? "700" : "400",
            color: disabled
              ? "#e0c39f"
              : selected
                ? "#ffffff"
                : planned || paused
                  ? colors.muted
                  : colors.ink,
            // Lifted a little to leave room for the pause mark underneath.
            marginTop: paused ? -7 : 0,
          }}
        >
          {day.day}
        </Text>
        {paused && (
          <View style={{ position: "absolute", bottom: 3 }}>
            <FontAwesome6 name="pause" size={8} color={colors.muted} />
          </View>
        )}
      </View>
    </Pressable>
  );
}
