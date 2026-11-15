import { describe, expect, it } from "vitest";
import { nextDueAfter } from "./recurrence";
import { tashkentDayKey, tashkentParts } from "./dates";

// Anchor: Monday 2026-03-02 09:30 in Asia/Tashkent.
const anchor = new Date(Date.UTC(2026, 2, 2, 4, 30)); // 09:30 +05 = 04:30 UTC

describe("nextDueAfter", () => {
  it("returns null for NONE", () => {
    expect(nextDueAfter(anchor, "NONE", 1, [])).toBeNull();
  });

  it("DAILY advances by interval days keeping Tashkent time", () => {
    const next = nextDueAfter(anchor, "DAILY", 1, [])!;
    expect(tashkentDayKey(next)).toBe("2026-03-03");
    expect(tashkentParts(next)).toMatchObject({ hour: 9, minute: 30 });

    const every3 = nextDueAfter(anchor, "DAILY", 3, [])!;
    expect(tashkentDayKey(every3)).toBe("2026-03-05");
  });

  it("DAILY crosses month boundary", () => {
    const endOfMonth = new Date(Date.UTC(2026, 1, 27, 4, 30)); // 2026-02-27 09:30 +05
    const next = nextDueAfter(endOfMonth, "DAILY", 2, [])!;
    expect(tashkentDayKey(next)).toBe("2026-03-01");
  });

  it("WEEKLY same weekday + interval weeks", () => {
    const next = nextDueAfter(anchor, "WEEKLY", 1, [])!;
    expect(tashkentDayKey(next)).toBe("2026-03-09"); // next Monday

    const biweekly = nextDueAfter(anchor, "WEEKLY", 2, [])!;
    expect(tashkentDayKey(biweekly)).toBe("2026-03-16");
  });

  it("WEEKLY with recurrenceDays picks next matching weekday", () => {
    // days: 0=Mon, 3=Thu
    const next = nextDueAfter(anchor, "WEEKLY", 1, [0, 3])!;
    expect(tashkentDayKey(next)).toBe("2026-03-05"); // Thu Mar 5
  });

  it("WEEKLY with recurrenceDays wrapping past base weekday", () => {
    // base Fri 2026-03-06; days Mon(0)+Wed(2) -> Mon Mar 9
    const fri = new Date(Date.UTC(2026, 2, 6, 4, 30));
    const next = nextDueAfter(fri, "WEEKLY", 1, [0, 2])!;
    expect(tashkentDayKey(next)).toBe("2026-03-09");
  });

  it("WEEKLY biweekly with days skips anchor week's later day when not multiple", () => {
    // biweekly (interval=2), days=[3] (Thu), base Mon Mar 2 (week 0):
    // Thu Mar 5 is week 0 -> 0 % 2 == 0 -> accepted (same week, later day).
    const sameWeek = nextDueAfter(anchor, "WEEKLY", 2, [3])!;
    expect(tashkentDayKey(sameWeek)).toBe("2026-03-05");

    // base itself a Thu, biweekly Thu: next = +14 days
    const thu = new Date(Date.UTC(2026, 2, 5, 4, 30));
    const nextThu = nextDueAfter(thu, "WEEKLY", 2, [3])!;
    expect(tashkentDayKey(nextThu)).toBe("2026-03-19");
  });

  it("MONTHLY clamps to last day of shorter month", () => {
    const jan31 = new Date(Date.UTC(2026, 0, 31, 4, 30));
    const next = nextDueAfter(jan31, "MONTHLY", 1, [])!;
    expect(tashkentDayKey(next)).toBe("2026-02-28");
  });

  it("MONTHLY crosses year boundary with interval", () => {
    const next = nextDueAfter(anchor, "MONTHLY", 3, [])!;
    expect(tashkentDayKey(next)).toBe("2026-06-02");
  });

  it("YEARLY clamps Feb 29 to Feb 28 in non-leap years", () => {
    const leapDay = new Date(Date.UTC(2024, 1, 29, 4, 30));
    const next = nextDueAfter(leapDay, "YEARLY", 1, [])!;
    expect(tashkentDayKey(next)).toBe("2025-02-28");
  });

  it("result is always strictly after the anchor date", () => {
    for (const unit of ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const) {
      const next = nextDueAfter(anchor, unit, 1, [0, 1, 2, 3, 4, 5, 6])!;
      expect(next.getTime()).toBeGreaterThan(anchor.getTime());
      expect(tashkentDayKey(next)).not.toBe(tashkentDayKey(anchor));
    }
  });
});
