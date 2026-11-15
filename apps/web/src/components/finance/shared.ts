// Shared finance types + date helpers (client side).

import { tashkentDayKey } from "@personal-os/core";

export type TxType = "INCOME" | "EXPENSE";
export type PaymentMethod = "CASH" | "CARD" | "TRANSFER" | "OTHER";
export type RecurrenceUnit = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type BudgetPeriod = "DAILY" | "WEEKLY" | "MONTHLY";

export type FinanceCategoryDto = {
  id: string;
  name: string;
  kind: TxType;
  color: string | null;
  isSystem: boolean;
  order: number;
  transactionCount: number;
};

export type TransactionDto = {
  id: string;
  type: TxType;
  amount: number;
  currency: string;
  occurredAt: string;
  categoryId: string | null;
  merchant: string | null;
  paymentMethod: PaymentMethod;
  note: string | null;
  recurrenceUnit: RecurrenceUnit;
  recurrenceInterval: number;
  nextOccurrenceAt: string | null;
  category: { id: string; name: string; color: string | null } | null;
};

export type BudgetDto = {
  id: string;
  period: BudgetPeriod;
  amount: number;
  currency: string;
  categoryId: string | null;
  spent: number;
  category: { id: string; name: string; color: string | null } | null;
};

export const CATEGORY_COLORS = [
  "#7c8cf8",
  "#4dd4c0",
  "#f6c945",
  "#ff6b6b",
  "#b48ef9",
  "#ff9f6b",
  "#6bd0ff",
  "#8fd96b",
];

export const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const UNIT_LABELS: Record<RecurrenceUnit, string> = {
  NONE: "Never",
  DAILY: "Daily",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
};

export function currentMonthKey(): string {
  return tashkentDayKey().slice(0, 7);
}

export function shiftMonth(monthKey: string, delta: number): string {
  const y = Number(monthKey.slice(0, 4));
  const m = Number(monthKey.slice(5, 7));
  const t = y * 12 + (m - 1) + delta;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

export function daysInMonth(monthKey: string): number {
  const y = Number(monthKey.slice(0, 4));
  const m = Number(monthKey.slice(5, 7));
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthLabel(monthKey: string): string {
  const y = Number(monthKey.slice(0, 4));
  const m = Number(monthKey.slice(5, 7));
  return `${MONTHS_SHORT[m - 1]} ${y}`;
}

/** "06 Nov" — Tashkent wall date from an ISO instant. */
export function dayLabel(iso: string): string {
  const t = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return `${String(t.getUTCDate()).padStart(2, "0")} ${MONTHS_SHORT[t.getUTCMonth()]}`;
}

/** YYYY-MM-DD for <input type="date"> from an ISO instant (Tashkent). */
export function dayInputValue(iso: string): string {
  const t = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(
    t.getUTCDate(),
  ).padStart(2, "0")}`;
}

/** Wall date "YYYY-MM-DD" → ISO instant at Tashkent midnight. */
export function dateToIso(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - 5 * 3600_000).toISOString();
}

export function recurrenceLabel(unit: RecurrenceUnit, interval: number): string {
  if (unit === "NONE") return "";
  const names: Record<Exclude<RecurrenceUnit, "NONE">, string> = {
    DAILY: "day",
    WEEKLY: "week",
    MONTHLY: "month",
    YEARLY: "year",
  };
  const name = names[unit as Exclude<RecurrenceUnit, "NONE">];
  return interval > 1 ? `Every ${interval} ${name}s` : `Every ${name}`;
}
