import { describe, expect, it } from "vitest";
import {
  emailSchema,
  loginSchema,
  noteSchema,
  preferencesSchema,
  registerSchema,
  taskCreateSchema,
  taskUpdateSchema,
  transactionSchema,
  budgetSchema,
} from "./schemas";

describe("emailSchema", () => {
  it("trims and lowercases", () => {
    expect(emailSchema.parse("  User@Example.COM ")).toBe("user@example.com");
  });

  it("rejects invalid emails", () => {
    expect(emailSchema.safeParse("nope").success).toBe(false);
    expect(emailSchema.safeParse("").success).toBe(false);
  });
});

describe("registerSchema / loginSchema", () => {
  it("accepts a minimal registration", () => {
    const parsed = registerSchema.parse({ email: "a@b.co", password: "12345678" });
    expect(parsed.email).toBe("a@b.co");
    expect(parsed.name).toBeUndefined();
  });

  it("rejects short passwords on register", () => {
    expect(registerSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(false);
  });

  it("requires a password on login but allows any non-empty", () => {
    expect(loginSchema.safeParse({ email: "a@b.co" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });
});

describe("taskCreateSchema", () => {
  it("applies defaults", () => {
    const parsed = taskCreateSchema.parse({ title: "Water plants" });
    expect(parsed).toMatchObject({
      title: "Water plants",
      priority: "MEDIUM",
      hasDueTime: false,
      isRoutine: false,
      recurrenceUnit: "NONE",
      recurrenceInterval: 1,
      recurrenceDays: [],
    });
  });

  it("rejects blank titles after trimming", () => {
    expect(taskCreateSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  it("validates due dates as ISO datetimes", () => {
    expect(taskCreateSchema.safeParse({ title: "x", dueDate: "2026-11-06" }).success).toBe(false);
    expect(
      taskCreateSchema.safeParse({ title: "x", dueDate: "2026-11-06T10:00:00.000Z" }).success,
    ).toBe(true);
    expect(taskCreateSchema.safeParse({ title: "x", dueDate: null }).success).toBe(true);
  });

  it("validates recurrence constraints", () => {
    expect(
      taskCreateSchema.safeParse({ title: "x", recurrenceInterval: 0 }).success,
    ).toBe(false);
    expect(
      taskCreateSchema.safeParse({ title: "x", recurrenceDays: [7] }).success,
    ).toBe(false);
    expect(
      taskCreateSchema.safeParse({ title: "x", recurrenceDays: [0, 6] }).success,
    ).toBe(true);
  });
});

describe("taskUpdateSchema", () => {
  it("allows partial updates plus status", () => {
    const parsed = taskUpdateSchema.parse({ status: "COMPLETED", order: 3 });
    expect(parsed.status).toBe("COMPLETED");
    expect(parsed.order).toBe(3);
  });

  it("rejects unknown statuses", () => {
    expect(taskUpdateSchema.safeParse({ status: "DONE" }).success).toBe(false);
  });
});

describe("noteSchema", () => {
  it("applies empty defaults", () => {
    const parsed = noteSchema.parse({});
    expect(parsed).toEqual({
      title: "",
      content: "",
      folderId: undefined,
      pinned: false,
      archived: false,
      tagNames: [],
    });
  });

  it("caps tag count at 20", () => {
    const tagNames = Array.from({ length: 21 }, (_, i) => `t${i}`);
    expect(noteSchema.safeParse({ tagNames }).success).toBe(false);
  });
});

describe("transactionSchema", () => {
  const base = { type: "EXPENSE", occurredAt: "2026-11-06T09:00:00.000Z" };

  it("applies currency and payment-method defaults", () => {
    const parsed = transactionSchema.parse({ ...base, amount: 25000 });
    expect(parsed.currency).toBe("UZS");
    expect(parsed.paymentMethod).toBe("CASH");
    expect(parsed.recurrenceUnit).toBe("NONE");
  });

  it("accepts decimal string amounts", () => {
    expect(transactionSchema.safeParse({ ...base, amount: "12.50" }).success).toBe(true);
    expect(transactionSchema.safeParse({ ...base, amount: "12.567" }).success).toBe(false);
  });

  it("rejects zero and negative amounts", () => {
    expect(transactionSchema.safeParse({ ...base, amount: 0 }).success).toBe(false);
    expect(transactionSchema.safeParse({ ...base, amount: -5 }).success).toBe(false);
  });

  it("requires occurredAt", () => {
    expect(transactionSchema.safeParse({ type: "INCOME", amount: 1 }).success).toBe(false);
  });
});

describe("budgetSchema", () => {
  it("accepts periods and positive amounts", () => {
    expect(budgetSchema.safeParse({ period: "DAILY", amount: 100000 }).success).toBe(true);
    expect(budgetSchema.safeParse({ period: "YEARLY", amount: 100000 }).success).toBe(false);
    expect(budgetSchema.safeParse({ period: "DAILY", amount: -1 }).success).toBe(false);
  });
});

describe("preferencesSchema", () => {
  it("validates HH:MM time fields", () => {
    expect(preferencesSchema.safeParse({ dailyAgendaTime: "08:30" }).success).toBe(true);
    expect(preferencesSchema.safeParse({ dailyAgendaTime: "8:30" }).success).toBe(false);
    expect(preferencesSchema.safeParse({ quietHoursStart: "22:00" }).success).toBe(true);
    expect(preferencesSchema.safeParse({ quietHoursStart: "22:0" }).success).toBe(false);
  });

  it("validates enums", () => {
    expect(preferencesSchema.safeParse({ language: "uz" }).success).toBe(true);
    expect(preferencesSchema.safeParse({ language: "jp" }).success).toBe(false);
    expect(preferencesSchema.safeParse({ asrMadhhab: "HANAFI" }).success).toBe(true);
    expect(preferencesSchema.safeParse({ asrMadhhab: "MALIKI" }).success).toBe(false);
    expect(preferencesSchema.safeParse({ prayerLeadMinutes: 30 }).success).toBe(true);
    expect(preferencesSchema.safeParse({ prayerLeadMinutes: -5 }).success).toBe(false);
  });
});
