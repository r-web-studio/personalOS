// Recurrence advance for tasks (Phase 3 planner).
// Semantics: the NEXT occurrence is strictly after the anchor DATE;
// wall-clock time (Asia/Tashkent) is preserved from the anchor.

import { tashkentDayKey, tashkentInstant, tashkentParts, weekdayMon0 } from "./dates";

export type RecurrenceUnitKey = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

const WEEK_MS = 7 * 86_400_000;

/**
 * Anchor for advancing a recurrence when a series item is completed/recorded:
 * - future base (due/occurred date still ahead) → use it as-is
 * - past or null base → "today" (Tashkent) at the base's wall time, so an
 *   overdue series skips stale slots instead of replaying them one by one
 */
export function recurrenceAnchor(base: Date | null, now: Date): Date {
  if (base && base.getTime() > now.getTime()) return base;
  const n = tashkentParts(now);
  if (!base) return now;
  const b = tashkentParts(base);
  return tashkentInstant(n.year, n.month, n.day, b.hour, b.minute, b.second);
}

function daysInMonth(year: number, month: number): number {
  // Day 0 of the following month = last day of `month` (1-based).
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Compute the next occurrence strictly after the anchor date `base`.
 * - DAILY: +interval days (time preserved)
 * - WEEKLY: +interval weeks, same weekday; if `recurrenceDays` (0=Mon..6=Sun)
 *   is non-empty, the next matching weekday whose week distance from the
 *   anchor week is a multiple of `interval` (0 = same week, later day).
 * - MONTHLY: +interval months, clamped to the target month's last day
 * - YEARLY: +interval years, clamped (Feb 29 -> Feb 28 in non-leap years)
 * Returns null for NONE (or if no candidate is found, which cannot happen
 * for valid input).
 */
export function nextDueAfter(
  base: Date,
  unit: RecurrenceUnitKey,
  interval: number,
  recurrenceDays: number[] = [],
): Date | null {
  if (unit === "NONE") return null;
  const iv = Math.max(1, Math.floor(interval || 1));
  const { year, month, day, hour, minute, second } = tashkentParts(base);

  if (unit === "DAILY") {
    return tashkentInstant(year, month, day + iv, hour, minute, second);
  }

  if (unit === "MONTHLY") {
    const totalMonths = year * 12 + (month - 1) + iv;
    const ny = Math.floor(totalMonths / 12);
    const nm = (totalMonths % 12) + 1;
    const nd = Math.min(day, daysInMonth(ny, nm));
    return tashkentInstant(ny, nm, nd, hour, minute, second);
  }

  if (unit === "YEARLY") {
    const ny = year + iv;
    const nd = Math.min(day, daysInMonth(ny, month));
    return tashkentInstant(ny, month, nd, hour, minute, second);
  }

  // WEEKLY
  const days = [...new Set(recurrenceDays)].filter((d) => d >= 0 && d <= 6);
  if (days.length === 0) {
    return tashkentInstant(year, month, day + iv * 7, hour, minute, second);
  }

  const baseKey = tashkentDayKey(base);
  const baseWeekStart = Date.UTC(year, month - 1, day - weekdayMon0(baseKey));

  for (let i = 1; i <= WEEK_MS / 86_400_000 * iv * 53; i++) {
    const candidate = tashkentInstant(year, month, day + i, hour, minute, second);
    const parts = tashkentParts(candidate);
    const weekday = weekdayMon0(tashkentDayKey(candidate));
    if (!days.includes(weekday)) continue;
    const candidateWeekStart = Date.UTC(parts.year, parts.month - 1, parts.day - weekday);
    const weeksDiff = Math.round((candidateWeekStart - baseWeekStart) / WEEK_MS);
    if (weeksDiff % iv === 0) return candidate;
  }
  return null;
}
