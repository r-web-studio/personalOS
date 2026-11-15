import { prisma } from "@personal-os/db";
import {
  addDaysKey,
  tashkentDayEnd,
  tashkentDayKey,
  tashkentDayStart,
  weekdayMon0,
} from "@personal-os/core";
import { ok, handleRouteError, requireUser } from "@/lib/api";
import { spentInPeriod, type BudgetPeriod } from "@/lib/finance";

function monthKeyOf(key: string): string {
  return key.slice(0, 7);
}

export async function GET() {
  try {
    const user = await requireUser();
    const now = new Date();
    const todayKey = tashkentDayKey(now);

    // ---- finance: last 6 months (income/expense) + current month by category
    let cursor = monthKeyOf(todayKey);
    const monthKeys: string[] = [];
    for (let i = 0; i < 6; i++) {
      monthKeys.unshift(cursor);
      const y = Number(cursor.slice(0, 4));
      const m = Number(cursor.slice(5, 7));
      const py = m === 1 ? y - 1 : y;
      const pm = m === 1 ? 12 : m - 1;
      cursor = `${py}-${String(pm).padStart(2, "0")}`;
    }
    const since = tashkentDayStart(`${monthKeys[0]}-01`);

    const txs = await prisma.transaction.findMany({
      where: { userId: user.sub, occurredAt: { gte: since } },
      select: { type: true, amount: true, occurredAt: true, categoryId: true, currency: true, category: { select: { name: true, color: true } } },
    });

    const monthly = monthKeys.map((k) => ({ key: k, income: 0, expense: 0 }));
    const monthIndex = new Map(monthKeys.map((k, i) => [k, i]));
    const currentMonthIndex = monthKeys.length - 1;
    const categoryTotalsMap = new Map<string, { name: string; color: string | null; total: number; categoryId: string }>();

    let thisMonthIncome = 0;
    let thisMonthExpense = 0;

    for (const t of txs) {
      const mk = monthKeyOf(tashkentDayKey(t.occurredAt));
      const idx = monthIndex.get(mk);
      const amount = Number(t.amount);
      if (idx !== undefined) {
        if (t.type === "INCOME") monthly[idx].income += amount;
        else monthly[idx].expense += amount;
      }
      if (idx === currentMonthIndex && t.type === "EXPENSE") {
        thisMonthExpense += amount;
        const key = t.categoryId ?? "__none__";
        const entry = categoryTotalsMap.get(key) ?? {
          name: t.category?.name ?? "Uncategorized",
          color: t.category?.color ?? "#8a93a6",
          total: 0,
          categoryId: t.categoryId ?? "",
        };
        entry.total += amount;
        categoryTotalsMap.set(key, entry);
      }
      if (idx === currentMonthIndex && t.type === "INCOME") thisMonthIncome += amount;
    }

    const categoryTotals = [...categoryTotalsMap.values()].sort((a, b) => b.total - a.total);

    // ---- budgets: configured budgets + spent in current period
    const budgets = await prisma.budget.findMany({
      where: { userId: user.sub },
      orderBy: [{ period: "asc" }],
      include: { category: true },
    });
    const budgetStats = await Promise.all(
      budgets.map(async (b) => {
        const spent = await spentInPeriod(
          user.sub,
          b.period as BudgetPeriod,
          b.categoryId,
          b.currency,
          now,
        );
        return {
          id: b.id,
          period: b.period,
          amount: Number(b.amount),
          spent,
          currency: b.currency,
          categoryId: b.categoryId,
          name: b.category?.name ?? "Overall",
          color: b.category?.color ?? "#7c8cf8",
        };
      }),
    );

    // ---- tasks: completion by week (last 8 weeks) + status counts + totals
    const weekStartKey = addDaysKey(todayKey, -weekdayMon0(todayKey));
    const sinceWeeks = tashkentDayStart(addDaysKey(weekStartKey, -7 * 7));

    const [completedTasks, allTasks] = await Promise.all([
      prisma.task.findMany({
        where: { userId: user.sub, completedAt: { gte: sinceWeeks } },
        select: { completedAt: true },
      }),
      prisma.task.findMany({
        where: { userId: user.sub },
        select: { status: true, priority: true, dueDate: true },
      }),
    ]);
    const weekKeys: string[] = [];
    const firstMonday = addDaysKey(weekStartKey, -7 * 7);
    for (let i = 0; i < 8; i++) weekKeys.push(addDaysKey(firstMonday, i * 7));
    const taskWeekly = weekKeys.map((k) => ({ key: k, completed: 0 }));
    const weekIndex = new Map(weekKeys.map((k, i) => [k, i]));
    for (const t of completedTasks) {
      const dayKey = tashkentDayKey(t.completedAt!);
      const monday = addDaysKey(dayKey, -weekdayMon0(dayKey));
      const idx = weekIndex.get(monday);
      if (idx !== undefined) taskWeekly[idx].completed += 1;
    }

    const statusRows = await prisma.task.groupBy({
      by: ["status"],
      where: { userId: user.sub },
      _count: { _all: true },
    });
    const taskStatus: Record<string, number> = { PENDING: 0, IN_PROGRESS: 0, COMPLETED: 0, CANCELLED: 0 };
    for (const r of statusRows) taskStatus[r.status] = r._count._all;

    const taskPriorityCounts = await prisma.task.groupBy({
      by: ["priority"],
      where: { userId: user.sub, status: { not: "CANCELLED" } },
      _count: { _all: true },
    });
    const priorityCounts: Record<string, number> = { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 };
    for (const r of taskPriorityCounts) priorityCounts[r.priority] = r._count._all;

    const totalTasks = await prisma.task.count({ where: { userId: user.sub } });
    const completedTasksAllTime = await prisma.task.count({
      where: { userId: user.sub, status: "COMPLETED" },
    });
    const pendingTasks = totalTasks - completedTasksAllTime - taskStatus.CANCELLED;

    return ok({
      monthly,
      categoryTotals,
      budgets: budgetStats,
      taskWeekly,
      taskStatus,
      priorityCounts,
      totals: { income: thisMonthIncome, expense: thisMonthExpense, balance: thisMonthIncome - thisMonthExpense },
      totalTasks,
      completedTasksAllTime,
      pendingTasks,
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
