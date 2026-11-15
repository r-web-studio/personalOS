// Server-side finance helpers (budget periods, spending, recurring materialization).

import { prisma } from "@personal-os/db";
import {
  addDaysKey,
  nextDueAfter,
  tashkentDayEnd,
  tashkentDayKey,
  tashkentDayStart,
  weekdayMon0,
} from "@personal-os/core";

export type BudgetPeriod = "DAILY" | "WEEKLY" | "MONTHLY";

/** Current period window in Asia/Tashkent for a budget period kind. */
export function currentPeriodRange(period: BudgetPeriod, now = new Date()): { start: Date; end: Date } {
  if (period === "DAILY") {
    const key = tashkentDayKey(now);
    return { start: tashkentDayStart(key), end: tashkentDayEnd(key) };
  }
  if (period === "WEEKLY") {
    const key = tashkentDayKey(now);
    const monday = addDaysKey(key, -weekdayMon0(key));
    return { start: tashkentDayStart(monday), end: tashkentDayEnd(addDaysKey(monday, 6)) };
  }
  // MONTHLY
  const key = tashkentDayKey(now);
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  const first = `${key.slice(0, 7)}-01`;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const nextFirst = `${ny}-${String(nm).padStart(2, "0")}-01`;
  return { start: tashkentDayStart(first), end: tashkentDayStart(nextFirst) };
}

/** Expenses spent inside the budget's current period (same currency only). */
export async function spentInPeriod(
  userId: string,
  period: BudgetPeriod,
  categoryId: string | null,
  currency: string,
  now = new Date(),
): Promise<number> {
  const { start, end } = currentPeriodRange(period, now);
  const agg = await prisma.transaction.aggregate({
    where: {
      userId,
      type: "EXPENSE",
      currency,
      occurredAt: { gte: start, lt: end },
      ...(categoryId ? { categoryId } : {}),
    },
    _sum: { amount: true },
  });
  return Number(agg._sum.amount ?? 0);
}

/**
 * Lazy materialization of recurring transaction templates: every due
 * `nextOccurrenceAt` (<= now) becomes a real occurrence row; the template's
 * `nextOccurrenceAt` advances past now (bounded to 120 rows per call).
 * Called before reads so balances never miss scheduled payments.
 */
export async function materializeRecurring(userId: string, now = new Date()): Promise<number> {
  const templates = await prisma.transaction.findMany({
    where: {
      userId,
      recurrenceUnit: { not: "NONE" },
      nextOccurrenceAt: { not: null, lte: now },
    },
    take: 50,
  });
  let created = 0;
  for (const tpl of templates) {
    let next = tpl.nextOccurrenceAt;
    let guard = 0;
    while (next && next.getTime() <= now.getTime() && guard < 120) {
      await prisma.transaction.create({
        data: {
          userId,
          type: tpl.type,
          amount: tpl.amount,
          currency: tpl.currency,
          occurredAt: next,
          categoryId: tpl.categoryId,
          merchant: tpl.merchant,
          paymentMethod: tpl.paymentMethod,
          note: tpl.note,
        },
      });
      created++;
      guard++;
      next = nextDueAfter(next, tpl.recurrenceUnit, tpl.recurrenceInterval, []);
    }
    await prisma.transaction.update({
      where: { id: tpl.id },
      data: { nextOccurrenceAt: next },
    });
  }
  return created;
}
