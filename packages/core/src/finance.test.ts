import { describe, expect, it } from "vitest";
import { formatAmount, formatMoney, parseAmount } from "./finance";
import { recurrenceAnchor } from "./recurrence";

describe("formatAmount", () => {
  it("groups thousands and drops integer decimals", () => {
    expect(formatAmount(1234567)).toBe("1,234,567");
    expect(formatAmount(0)).toBe("0");
  });
  it("keeps up to 2 decimals for non-integers", () => {
    expect(formatAmount(12.5)).toBe("12.5");
    expect(formatAmount("12.345")).toBe("12.35");
  });
  it("handles numeric strings and invalid input", () => {
    expect(formatAmount("15000")).toBe("15,000");
    expect(formatAmount("abc")).toBe("0");
  });
});

describe("formatMoney", () => {
  it("appends the currency code", () => {
    expect(formatMoney(25000)).toBe("25,000 UZS");
    expect(formatMoney("99.95", "USD")).toBe("99.95 USD");
  });
});

describe("parseAmount", () => {
  it("parses plain integers and decimals", () => {
    expect(parseAmount("12000")).toBe(12000);
    expect(parseAmount("120.50")).toBe(120.5);
  });
  it("parses grouped thousands", () => {
    expect(parseAmount("1,250,000")).toBe(1250000);
    expect(parseAmount("1 250 000")).toBe(1250000);
  });
  it("parses comma decimals", () => {
    expect(parseAmount("12,50")).toBe(12.5);
  });
  it("rejects zero, negatives, garbage", () => {
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("")).toBeNull();
  });
});

describe("recurrenceAnchor", () => {
  const now = new Date(Date.UTC(2026, 10, 6, 6, 0)); // 2026-11-06 11:00 Tashkent

  it("keeps a future base unchanged", () => {
    const future = new Date(Date.UTC(2026, 10, 7, 8, 0));
    expect(recurrenceAnchor(future, now).toISOString()).toBe(future.toISOString());
  });

  it("moves a past base to today at its wall time", () => {
    const past = new Date(Date.UTC(2026, 9, 1, 4, 30)); // 2026-10-01 09:30 Tashkent
    const anchored = recurrenceAnchor(past, now);
    const wall = new Date(anchored.getTime() + 5 * 3600_000); // back to Tashkent wall clock
    expect(wall.getUTCDate()).toBe(6); // today in Tashkent
    expect(wall.getUTCHours()).toBe(9);
    expect(wall.getUTCMinutes()).toBe(30);
    // 09:30 today is before 11:00 now — next occurrence still advances past it.
  });

  it("anchors null base to now", () => {
    expect(recurrenceAnchor(null, now).toISOString()).toBe(now.toISOString());
  });

  it("past base with future time-of-day still lands after now", () => {
    const past = new Date(Date.UTC(2026, 9, 1, 10, 0)); // 15:00 Tashkent > 11:00 now
    const anchored = recurrenceAnchor(past, now);
    expect(anchored.getTime()).toBeGreaterThan(now.getTime());
    const wall = new Date(anchored.getTime() + 5 * 3600_000);
    expect(wall.getUTCHours()).toBe(15);
    expect(wall.getUTCDate()).toBe(6);
  });
});
