/**
 * Regular runs: pure day-and-time maths. No database, no time zones by name.
 *
 * Days are a bitmask (bit 0 = Sunday). The browser converts local days and time to UTC
 * with its current offset (`Date#getTimezoneOffset`, minutes behind UTC) before saving,
 * and back again to show them.
 */
const DAY = 1440;
export const SCHEDULES_PER_SQUAD = 10;
/** An alert that's this late (worker down, say) isn't worth sending. */
export const PROMPT_WINDOW_MIN = 60;
/** A squad run at the same place started this recently means someone's already on it. */
export const ALREADY_RUNNING_MIN = 180;
export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function daysToMask(days: number[]): number {
  return days.reduce((mask, d) => (Number.isInteger(d) && d >= 0 && d <= 6 ? mask | (1 << d) : mask), 0);
}

export function maskToDays(mask: number): number[] {
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => mask & (1 << d));
}

/** Rotate every day in the mask by `shift` days (−1, 0 or +1). */
function shiftMask(mask: number, shift: number): number {
  return daysToMask(maskToDays(mask).map((d) => (((d + shift) % 7) + 7) % 7));
}

/** Local days + "minutes after midnight" → UTC. `offsetMin` is `getTimezoneOffset()` (UTC − local). */
export function localToUtc(days: number[], minute: number, offsetMin: number): { days: number; minuteUtc: number } {
  const total = minute + offsetMin;
  const shift = Math.floor(total / DAY);
  return { days: shiftMask(daysToMask(days), shift), minuteUtc: ((total % DAY) + DAY) % DAY };
}

export function utcToLocal(daysMask: number, minuteUtc: number, offsetMin: number): { days: number[]; minute: number } {
  const total = minuteUtc - offsetMin;
  const shift = Math.floor(total / DAY);
  return { days: maskToDays(shiftMask(daysMask, shift)), minute: ((total % DAY) + DAY) % DAY };
}

export function parseClock(value: unknown): number | null {
  const m = typeof value === "string" ? /^(\d{1,2}):(\d{2})$/.exec(value.trim()) : null;
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** "Tue, Thu · 11:30 AM" style text, from local days and minute. */
export function describeSchedule(days: number[], minute: number): string {
  const names = days.length === 7 ? "Every day" : sameDays(days, [1, 2, 3, 4, 5]) ? "Weekdays" : days.map((d) => DAY_NAMES[d]).join(", ");
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  const clock = `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  return `${names} · ${clock}`;
}

function sameDays(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((d, i) => d === b[i]);
}

/** The most recent scheduled moment at or before `now`, within the last day, or null. */
export function lastSlot(daysMask: number, minuteUtc: number, now: Date): Date | null {
  for (const back of [0, 1]) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - back));
    if (!(daysMask & (1 << day.getUTCDay()))) continue;
    const slot = new Date(day.getTime() + minuteUtc * 60_000);
    if (slot.getTime() <= now.getTime()) return slot;
  }
  return null;
}

/** Should the squad be asked now? Once per slot, and only close to the time. */
export function isDue(s: { days: number; minuteUtc: number; lastPromptedAt: Date | null }, now: Date): Date | null {
  const slot = lastSlot(s.days, s.minuteUtc, now);
  if (!slot) return null;
  if (now.getTime() - slot.getTime() > PROMPT_WINDOW_MIN * 60_000) return null;
  if (s.lastPromptedAt && s.lastPromptedAt.getTime() >= slot.getTime()) return null;
  return slot;
}
