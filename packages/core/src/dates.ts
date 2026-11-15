// Asia/Tashkent date helpers (UTC+5, no DST — but implemented via Intl for correctness).

const TZ = "Asia/Tashkent";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const partFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

export interface TashkentParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function tashkentParts(date: Date = new Date()): TashkentParts {
  const parts = partFormatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "0");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

/** Local calendar day key "YYYY-MM-DD" in Asia/Tashkent. */
export function tashkentDayKey(date: Date = new Date()): string {
  return dayFormatter.format(date); // en-CA => YYYY-MM-DD
}

/** UTC instant for local midnight of the given Tashkent day key. */
export function tashkentDayStart(dayKey: string): Date {
  const [y, m, d] = dayKey.split("-").map(Number);
  // Local midnight Tashkent = 19:00 UTC previous day (UTC+5)
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0) - 5 * 3600_000);
}

export function tashkentDayEnd(dayKey: string): Date {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1) - 5 * 3600_000); // next local midnight
}

/** Add days to a "YYYY-MM-DD" key. */
export function addDaysKey(dayKey: string, days: number): string {
  const start = tashkentDayStart(dayKey);
  const shifted = new Date(start.getTime() + days * 86_400_000);
  return tashkentDayKey(shifted);
}

/** Minutes since local midnight from "HH:MM". */
export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToHHMM(total: number): string {
  const t = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60);
  const m = t % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Quiet-hours check over a window that may wrap midnight.
 * Returns true when `nowMin` lies in [start, end) (mod 1440).
 */
export function inQuietHours(nowMin: number, start: string, end: string): boolean {
  const s = hhmmToMinutes(start);
  const e = hhmmToMinutes(end);
  if (s === e) return false;
  return s < e ? nowMin >= s && nowMin < e : nowMin >= s || nowMin < e;
}

/** Weekday 0=Mon .. 6=Sun (ISO) for a Tashkent day key. */
export function weekdayMon0(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return (js + 6) % 7; // 0=Mon..6=Sun
}

/** Inverse of tashkentParts: instant for a wall-clock time in Asia/Tashkent. */
export function tashkentInstant(
  year: number,
  month: number, // 1-12
  day: number, // may overflow; normalized (e.g. day 32 -> next month)
  hour = 0,
  minute = 0,
  second = 0,
): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second) - 5 * 3600_000);
}
