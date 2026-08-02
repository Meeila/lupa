/**
 * Picking a plan's days on a calendar. A selection is a start day plus a
 * length, driven either by tapping days or by typing a count.
 */
export type DaySelection = {
  start: Date;
  /** 0 means nothing is selected. */
  days: number;
  /** True between a first and second tap, so the next tap closes the range. */
  awaitingEnd: boolean;
};

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysBetween(a: Date, b: Date): number {
  // Rounding absorbs DST-shortened days.
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86_400_000);
}

/**
 * A tap either opens a new range or closes the one in progress. Tapping before
 * the current start restarts there, so dragging backwards never inverts a range.
 */
export function selectDay(
  current: DaySelection,
  picked: Date,
  maxDays: number,
): DaySelection {
  const day = startOfDay(picked);
  if (!current.awaitingEnd || day < startOfDay(current.start)) {
    return { start: day, days: 1, awaitingEnd: true };
  }
  const span = daysBetween(current.start, day) + 1;
  return { start: startOfDay(current.start), days: Math.min(span, maxDays), awaitingEnd: false };
}

/** Typing or stepping a count keeps the start and re-measures the range from it. */
export function setDayCount(current: DaySelection, n: number, maxDays: number): DaySelection {
  return {
    start: current.start,
    days: Math.max(0, Math.min(n, maxDays)),
    awaitingEnd: false,
  };
}

/** The last day covered, or null when nothing is selected. */
export function selectionEnd(selection: DaySelection): Date | null {
  if (selection.days <= 0) return null;
  const s = startOfDay(selection.start);
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + selection.days - 1);
}
