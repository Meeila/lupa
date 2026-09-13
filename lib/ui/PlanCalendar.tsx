import { addDays, differenceInCalendarDays, format } from "date-fns";

import { formatDate } from "../i18n/dates";
import { Text, View } from "react-native";
import { Calendar, type DateData } from "react-native-calendars";

import colors from "./colors";

export type Marked = Record<string, any>;

export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

/** Fill [from, to] inclusive with solid tiles. */
export function markRange(from: Date, to: Date, color: string, into: Marked = {}): Marked {
  const span = Math.min(differenceInCalendarDays(to, from), 365);
  for (let i = 0; i <= span; i++) {
    into[toISODate(addDays(from, i))] = {
      customStyles: {
        container: { backgroundColor: color, borderRadius: 10 },
        text: { color: "#ffffff" },
      },
    };
  }
  return into;
}

/** Outline a day, keeping any fill it already has. */
/**
 * Outlines a stretch of days without filling them: the plan is for these days,
 * but the food has not been bought yet.
 */
export function markRangeOutline(from: Date, to: Date, color: string, into: Marked = {}): Marked {
  const span = Math.min(differenceInCalendarDays(to, from), 365);
  for (let i = 0; i <= span; i++) {
    into[toISODate(addDays(from, i))] = {
      customStyles: {
        container: { borderWidth: 1, borderColor: color, borderRadius: 10 },
        text: { color: colors.muted },
      },
    };
  }
  return into;
}

export function markOutline(into: Marked, day: Date, color: string): Marked {
  const iso = toISODate(day);
  into[iso] = {
    customStyles: {
      container: {
        ...(into[iso]?.customStyles?.container ?? {}),
        borderWidth: 1,
        borderColor: color,
        borderRadius: 10,
      },
      text: into[iso]?.customStyles?.text ?? { color: colors.ink },
    },
  };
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
        markedDates={markedDates}
        onDayPress={onDayPress}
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
