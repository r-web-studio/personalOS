import { describe, expect, it } from "vitest";
import {
  APP_TIMEZONE,
  ASR_MADHHABS,
  DEFAULT_CURRENCY,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_TASK_CATEGORIES,
  PRAYER_DISPLAY_NAMES,
  PRAYER_METHODS,
  PRAYER_NAMES,
} from "./constants";

describe("category presets", () => {
  it("expense, income and task categories have unique names", () => {
    for (const list of [
      DEFAULT_EXPENSE_CATEGORIES,
      DEFAULT_INCOME_CATEGORIES,
      DEFAULT_TASK_CATEGORIES,
    ]) {
      const names = list.map((c) => c.name);
      expect(new Set(names).size).toBe(names.length);
      expect(list.length).toBeGreaterThan(0);
    }
  });

  it("expense categories cover the plan's required set", () => {
    const names = DEFAULT_EXPENSE_CATEGORIES.map((c) => c.name);
    for (const required of ["Food", "Transport", "Bills", "Health", "Other"]) {
      expect(names).toContain(required);
    }
  });
});

describe("prayer constants", () => {
  it("has the six named prayer times with display names", () => {
    expect(PRAYER_NAMES).toHaveLength(6);
    for (const name of PRAYER_NAMES) {
      expect(PRAYER_DISPLAY_NAMES[name]).toBeTruthy();
    }
  });

  it("has exactly one default calculation method", () => {
    const defaults = PRAYER_METHODS.filter((m) => m.default);
    expect(defaults).toHaveLength(1);
    expect(defaults[0].id).toBe(3);
  });

  it("has Shafi and Hanafi madhabs with AlAdhan school ids", () => {
    expect(ASR_MADHHABS).toHaveLength(2);
    expect(ASR_MADHHABS.find((m) => m.id === "SHAFI")?.school).toBe(0);
    expect(ASR_MADHHABS.find((m) => m.id === "HANAFI")?.school).toBe(1);
  });
});

describe("app-wide constants", () => {
  it("uses Asia/Tashkent and UZS", () => {
    expect(APP_TIMEZONE).toBe("Asia/Tashkent");
    expect(DEFAULT_CURRENCY).toBe("UZS");
  });
});
