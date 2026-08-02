import { addDays, differenceInCalendarDays, format } from "date-fns";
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
  current,
}: {
  markedDates: Marked;
  onDayPress?: (day: DateData) => void;
  minDate?: string;
  current?: string;
}) {
  return (
    <View style={{ borderRadius: 10, overflow: "hidden", backgroundColor: colors.card }}>
      <Calendar
        current={current}
        minDate={minDate}
        enableSwipeMonths
        markingType="custom"
        markedDates={markedDates}
        onDayPress={onDayPress}
        disableAllTouchEventsForDisabledDays
        renderHeader={(date: any) => (
          <View style={{ flex: 1, alignItems: "flex-start" }}>
            <Text style={{ fontSize: 17, fontWeight: "600", color: colors.ink }}>
              {format(new Date(date), "MMMM yyyy")}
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
