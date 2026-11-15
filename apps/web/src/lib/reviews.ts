import { prisma } from "@personal-os/db";

export interface MonthlyAutoData {
  tasks: {
    created: number;
    completed: number;
    pending: number;
    completionRate: number;
  };
  finance: {
    totalIncome: number;
    totalExpense: number;
    netSavings: number;
    topExpenseCategories: Array<{ name: string; amount: number; color?: string | null }>;
  };
  notes: {
    created: number;
  };
  prayers: {
    totalLogged: number;
    onTime: number;
    late: number;
    missed: number;
  };
}

export async function computeMonthlyAutoData(
  userId: string,
  year: number,
  month: number,
): Promise<MonthlyAutoData> {
  // Tashkent is UTC+5
  const monthStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0) - 5 * 3600_000);
  const monthEnd = new Date(Date.UTC(year, month, 1, 0, 0, 0) - 5 * 3600_000);

  const dbDateStart = new Date(Date.UTC(year, month - 1, 1));
  const dbDateEnd = new Date(Date.UTC(year, month, 1));

  // 1. Tasks
  const [created, completed, pending] = await Promise.all([
    prisma.task.count({
      where: { userId, createdAt: { gte: monthStart, lt: monthEnd } },
    }),
    prisma.task.count({
      where: { userId, status: "COMPLETED", completedAt: { gte: monthStart, lt: monthEnd } },
    }),
    prisma.task.count({
      where: { userId, status: "PENDING" },
    }),
  ]);

  const completionRate = created > 0 ? Math.round((completed / created) * 100) : 0;

  // 2. Finance
  const transactions = await prisma.transaction.findMany({
    where: { userId, occurredAt: { gte: monthStart, lt: monthEnd } },
    include: { category: { select: { name: true, color: true } } },
  });

  let totalIncome = 0;
  let totalExpense = 0;
  const categoryExpenseMap = new Map<string, { amount: number; color?: string | null }>();

  for (const tx of transactions) {
    const amt = Number(tx.amount);
    if (tx.type === "INCOME") {
      totalIncome += amt;
    } else {
      totalExpense += amt;
      const catName = tx.category?.name ?? "Uncategorized";
      const existing = categoryExpenseMap.get(catName) ?? { amount: 0, color: tx.category?.color };
      categoryExpenseMap.set(catName, {
        amount: existing.amount + amt,
        color: tx.category?.color ?? existing.color,
      });
    }
  }

  const topExpenseCategories = Array.from(categoryExpenseMap.entries())
    .map(([name, data]) => ({ name, amount: data.amount, color: data.color }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  // 3. Notes
  const notesCreated = await prisma.note.count({
    where: { userId, createdAt: { gte: monthStart, lt: monthEnd } },
  });

  // 4. Prayer logs
  const prayerLogs = await prisma.prayerLog.findMany({
    where: { userId, date: { gte: dbDateStart, lt: dbDateEnd } },
  });

  let onTime = 0;
  let late = 0;
  let missed = 0;
  for (const log of prayerLogs) {
    if (log.status === "ON_TIME") onTime++;
    else if (log.status === "LATE") late++;
    else if (log.status === "MISSED") missed++;
  }

  return {
    tasks: {
      created,
      completed,
      pending,
      completionRate,
    },
    finance: {
      totalIncome,
      totalExpense,
      netSavings: totalIncome - totalExpense,
      topExpenseCategories,
    },
    notes: {
      created: notesCreated,
    },
    prayers: {
      totalLogged: prayerLogs.length,
      onTime,
      late,
      missed,
    },
  };
}
