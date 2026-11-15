import { describe, expect, it } from "vitest";
import {
  addDaysKey,
  hhmmToMinutes,
  inQuietHours,
  minutesToHHMM,
  tashkentDayEnd,
  tashkentDayKey,
  tashkentDayStart,
  tashkentParts,
  weekdayMon0,
} from "./dates";

describe("tashkentDayKey", () => {
  it("maps UTC instants to the Asia/Tashkent calendar day", () => {
    expect(tashkentDayKey(new Date("2026-11-06T00:00:00Z"))).toBe("2026-11-06");
    // 20:00 UTC = 01:00 next day in Tashkent (UTC+5)
    expect(tashkentDayKey(new Date("2026-11-05T20:00:00Z"))).toBe("2026-11-06");
    // 18:59 UTC = 23:59 same day in Tashkent
    expect(tashkentDayKey(new Date("2026-11-05T18:59:00Z"))).toBe("2026-11-05");
  });
});

describe("tashkentParts", () => {
  it("returns wall-clock parts in Tashkent", () => {
    const parts = tashkentParts(new Date("2026-11-05T20:30:15Z"));
    expect(parts).toEqual({ year: 2026, month: 11, day: 6, hour: 1, minute: 30, second: 15 });
  });
});

describe("tashkentDayStart / tashkentDayEnd", () => {
  it("local midnight is 19:00 UTC of the previous day", () => {
    expect(tashkentDayStart("2026-11-06").toISOString()).toBe("2026-11-05T19:00:00.000Z");
    expect(tashkentDayEnd("2026-11-06").toISOString()).toBe("2026-11-06T19:00:00.000Z");
  });

  it("covers exactly one local day", () => {
    const start = tashkentDayStart("2026-11-06").getTime();
    const end = tashkentDayEnd("2026-11-06").getTime();
    expect(end - start).toBe(86_400_000);
  });
});

describe("addDaysKey", () => {
  it("crosses month and year boundaries", () => {
    expect(addDaysKey("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDaysKey("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDaysKey("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("round-trips within a month", () => {
    expect(addDaysKey(addDaysKey("2026-11-06", 5), -5)).toBe("2026-11-06");
  });
});

describe("hhmm conversions", () => {
  it("converts HH:MM to minutes and back", () => {
    expect(hhmmToMinutes("00:00")).toBe(0);
    expect(hhmmToMinutes("09:05")).toBe(545);
    expect(hhmmToMinutes("23:59")).toBe(1439);
  });

  it("normalizes out-of-range totals", () => {
    expect(minutesToHHMM(0)).toBe("00:00");
    expect(minutesToHHMM(1439)).toBe("23:59");
    expect(minutesToHHMM(1440)).toBe("00:00");
    expect(minutesToHHMM(-1)).toBe("23:59");
    expect(minutesToHHMM(hhmmToMinutes("21:45"))).toBe("21:45");
  });
});

describe("inQuietHours", () => {
  it("handles a non-wrapping window", () => {
    expect(inQuietHours(hhmmToMinutes("12:00"), "09:00", "17:00")).toBe(true);
    expect(inQuietHours(hhmmToMinutes("08:59"), "09:00", "17:00")).toBe(false);
    expect(inQuietHours(hhmmToMinutes("17:00"), "09:00", "17:00")).toBe(false);
  });

  it("handles a window that wraps midnight", () => {
    expect(inQuietHours(hhmmToMinutes("23:00"), "22:00", "07:00")).toBe(true);
    expect(inQuietHours(hhmmToMinutes("06:59"), "22:00", "07:00")).toBe(true);
    expect(inQuietHours(hhmmToMinutes("07:00"), "22:00", "07:00")).toBe(false);
    expect(inQuietHours(hhmmToMinutes("12:00"), "22:00", "07:00")).toBe(false);
    expect(inQuietHours(hhmmToMinutes("22:00"), "22:00", "07:00")).toBe(true);
  });

  it("treats equal start and end as no quiet hours", () => {
    expect(inQuietHours(hhmmToMinutes("10:00"), "10:00", "10:00")).toBe(false);
  });
});

describe("weekdayMon0", () => {
  it("returns ISO weekday with Monday = 0", () => {
    expect(weekdayMon0("2026-11-02")).toBe(0); // Monday
    expect(weekdayMon0("2026-11-06")).toBe(4); // Friday
    expect(weekdayMon0("2026-11-08")).toBe(6); // Sunday
  });
});
