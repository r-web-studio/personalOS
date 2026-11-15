import { prisma } from "@personal-os/db";
import { budgetSchema } from "@personal-os/core";
import { ok, parseBody, handleRouteError, requireUser, ApiError } from "@/lib/api";
import { spentInPeriod, type BudgetPeriod } from "@/lib/finance";

function shape(b: {
  id: string;
  period: string;
  amount: unknown;
  currency: string;
  categoryId: string | null;
  category?: { id: string; name: string; color: string | null } | null;
  spent?: number;
}) {
  return { ...b, amount: Number(b.amount), spent: b.spent ?? 0 };
}

export async function GET() {
  try {
    const user = await requireUser();
    const budgets = await prisma.budget.findMany({
      where: { userId: user.sub },
      orderBy: [{ period: "asc" }],
      include: { category: true },
    });
    const now = new Date();
    const withSpent = await Promise.all(
      budgets.map(async (b) =>
        shape({
          ...b,
          spent: await spentInPeriod(
            user.sub,
            b.period as BudgetPeriod,
            b.categoryId,
            b.currency,
            now,
          ),
        }),
      ),
    );
    return ok({ budgets: withSpent });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(budgetSchema, req);

    if (data.categoryId) {
      const cat = await prisma.category.findFirst({
        where: { id: data.categoryId, userId: user.sub },
        select: { id: true },
      });
      if (!cat) throw new ApiError(404, "Category not found");
    }

    // unique(userId, period, categoryId) cannot be relied on for NULL
    // categoryId (Postgres treats NULLs as distinct) → upsert at app level.
    const existing = await prisma.budget.findFirst({
      where: {
        userId: user.sub,
        period: data.period,
        categoryId: data.categoryId ?? null,
      },
    });
    const amount = Number(data.amount);
    const budget = existing
      ? await prisma.budget.update({
          where: { id: existing.id },
          data: { amount, currency: data.currency },
          include: { category: true },
        })
      : await prisma.budget.create({
          data: {
            userId: user.sub,
            period: data.period,
            amount,
            currency: data.currency,
            categoryId: data.categoryId ?? null,
          },
          include: { category: true },
        });

    const spent = await spentInPeriod(
      user.sub,
      budget.period as BudgetPeriod,
      budget.categoryId,
      budget.currency,
    );
    return ok({ budget: shape({ ...budget, spent }) }, { status: existing ? 200 : 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
