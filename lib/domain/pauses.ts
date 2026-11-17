/**
 * Days the diet is on hold.
 *
 * A paused day is a day nothing is eaten from the freezer: the pet is away, or
 * on other food. The portion is not lost — every count of "days of food" skips
 * the paused days, so whatever was due moves on to the next day that is not.
 *
 * Days are local calendar dates written "2026-11-21". Everything here is pure;
 * the rows themselves live in `diet_pauses`.
 */
export type PausedDays = ReadonlySet<string>;

export const NO_PAUSES: PausedDays = new Set<string>();

/** Longest stretch one tap can pause — a long holiday, not a typo. */
export const MAX_PAUSE_DAYS = 60;

function atMidnight(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Built by calendar fields rather than by adding 24 hours, which drifts across a clock change. */
function plusDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function dayFromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isPaused(d: Date, paused: PausedDays): boolean {
  return paused.has(dayKey(d));
}

/** The keys of `count` consecutive days starting at `from`. */
export function dayKeysFrom(from: Date, count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) out.push(dayKey(plusDays(from, i)));
  return out;
}

/** How many days in [from, to) are fed — `to` itself is not counted. */
export function feedingDaysBetween(from: Date, to: Date, paused: PausedDays): number {
  const start = atMidnight(from);
  const end = atMidnight(to);
  // Rounding absorbs the 23- and 25-hour days around a clock change.
  const span = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  if (span <= 0) return 0;
  if (paused.size === 0) return span;
  let fed = 0;
  for (let i = 0; i < span; i++) if (!paused.has(dayKey(plusDays(start, i)))) fed++;
  return fed;
}

/** The next `count` days that are fed, starting at `from` and stepping over paused ones. */
export function feedingDays(from: Date, count: number, paused: PausedDays): Date[] {
  const out: Date[] = [];
  const start = atMidnight(from);
  // Every paused day can cost at most one extra step, so this always ends.
  const limit = count + paused.size;
  for (let i = 0; out.length < count && i < limit; i++) {
    const day = plusDays(start, i);
    if (!paused.has(dayKey(day))) out.push(day);
  }
  return out;
}

/** The unbroken run of paused days that `key` sits in, in order — empty if it isn't paused. */
export function pausedStretch(key: string, paused: PausedDays): string[] {
  if (!paused.has(key)) return [];
  const day = dayFromKey(key);
  const out = [key];
  for (let i = 1; paused.has(dayKey(plusDays(day, -i))); i++) out.unshift(dayKey(plusDays(day, -i)));
  for (let i = 1; paused.has(dayKey(plusDays(day, i))); i++) out.push(dayKey(plusDays(day, i)));
  return out;
}

/** Each paused day as the stretch of time it takes out, earliest first. */
function intervals(paused: PausedDays): [number, number][] {
  return [...paused]
    .sort()
    .map((key): [number, number] => {
      const day = dayFromKey(key);
      return [day.getTime(), plusDays(day, 1).getTime()];
    });
}

/** Milliseconds between two instants during which food was being eaten. */
export function feedingTimeBetween(from: Date, to: Date, paused: PausedDays): number {
  const a = from.getTime();
  const b = to.getTime();
  if (b <= a) return 0;
  let held = 0;
  for (const [start, end] of intervals(paused)) {
    held += Math.max(0, Math.min(b, end) - Math.max(a, start));
  }
  return b - a - held;
}

/** The instant by which `ms` of eating time has passed since `from`. */
export function afterFeedingTime(from: Date, ms: number, paused: PausedDays): Date {
  let cursor = from.getTime();
  let left = ms;
  for (const [start, end] of intervals(paused)) {
    if (end <= cursor) continue;
    if (start > cursor) {
      const gap = start - cursor;
      if (left <= gap) return new Date(cursor + left);
      left -= gap;
    }
    cursor = end;
  }
  return new Date(cursor + left);
}
