import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(254)
  .email("Enter a valid email address");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(1).max(80).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export const taskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
export const taskStatusSchema = z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);
export const recurrenceUnitSchema = z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(500),
  description: z.string().trim().max(5000).optional(),
  priority: taskPrioritySchema.default("MEDIUM"),
  categoryId: z.string().cuid().nullish(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).nullish(),
  dueDate: z.iso.datetime().nullish(), // ISO; server converts to Asia/Tashkent semantics
  hasDueTime: z.boolean().default(false),
  parentId: z.string().cuid().nullish(),
  isRoutine: z.boolean().default(false),
  recurrenceUnit: recurrenceUnitSchema.default("NONE"),
  recurrenceInterval: z.number().int().min(1).max(365).default(1),
  recurrenceDays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  recurrenceEndAt: z.iso.datetime().nullish(),
});

export const taskUpdateSchema = taskCreateSchema.partial().extend({
  status: taskStatusSchema.optional(),
  order: z.number().int().optional(),
});

export const noteSchema = z.object({
  title: z.string().trim().max(300).default(""),
  content: z.string().max(200_000).default(""),
  folderId: z.string().cuid().nullish(),
  pinned: z.boolean().default(false),
  archived: z.boolean().default(false),
  tagNames: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  linkedTaskIds: z.array(z.string().cuid()).max(50).optional(),
});

export const transactionTypeSchema = z.enum(["INCOME", "EXPENSE"]);
export const paymentMethodSchema = z.enum(["CASH", "CARD", "TRANSFER", "OTHER"]);

export const transactionSchema = z.object({
  type: transactionTypeSchema,
  amount: z
    .number()
    .positive("Amount must be positive")
    .max(999_999_999_999_999.99)
    .or(z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid amount")),
  currency: z.string().trim().length(3).default("UZS"),
  occurredAt: z.iso.datetime(),
  categoryId: z.string().cuid().nullish(),
  merchant: z.string().trim().max(200).nullish(),
  paymentMethod: paymentMethodSchema.default("CASH"),
  note: z.string().trim().max(1000).nullish(),
  recurrenceUnit: recurrenceUnitSchema.default("NONE"),
  recurrenceInterval: z.number().int().min(1).max(365).default(1),
  nextOccurrenceAt: z.iso.datetime().nullish(), // set when recurrenceUnit != NONE
});

export const budgetSchema = z.object({
  period: z.enum(["DAILY", "WEEKLY", "MONTHLY"]),
  amount: z.number().positive(),
  currency: z.string().trim().length(3).default("UZS"),
  categoryId: z.string().cuid().nullish(),
});

export const preferencesSchema = z.object({
  language: z.enum(["en", "uz", "ru"]).optional(),
  timezone: z.string().min(1).max(64).optional(),
  currency: z.string().trim().length(3).optional(),
  theme: z.enum(["dark", "light"]).optional(),
  name: z.string().trim().max(80).nullish(),
  dailyQuote: z.boolean().optional(),
  regionCode: z.string().trim().max(40).nullish(),
  cityCode: z.string().trim().max(40).nullish(),
  prayerMethodId: z.number().int().min(0).max(99).optional(),
  asrMadhhab: z.enum(["SHAFI", "HANAFI"]).optional(),
  prayerNotifications: z.boolean().optional(),
  prayerLeadMinutes: z.number().int().min(0).max(180).optional(),
  prayerNotifyFajr: z.boolean().optional(),
  prayerNotifyDhuhr: z.boolean().optional(),
  prayerNotifyAsr: z.boolean().optional(),
  prayerNotifyMaghrib: z.boolean().optional(),
  prayerNotifyIsha: z.boolean().optional(),
  dailyAgendaEnabled: z.boolean().optional(),
  dailyAgendaTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  taskRemindersEnabled: z.boolean().optional(),
  eveningReviewEnabled: z.boolean().optional(),
  eveningReviewTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  budgetInDailyMessage: z.boolean().optional(),
  quietHoursStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  quietHoursEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;
export type NoteInput = z.infer<typeof noteSchema>;
export type TransactionInput = z.infer<typeof transactionSchema>;
export type BudgetInput = z.infer<typeof budgetSchema>;
export type PreferencesInput = z.infer<typeof preferencesSchema>;
