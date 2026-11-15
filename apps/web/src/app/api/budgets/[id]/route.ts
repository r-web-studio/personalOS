import { prisma } from "@personal-os/db";
import { z } from "zod";
import { ok, parsePatch, handleRouteError, requireUser, ApiError } from "@/lib/api";
import { spentInPeriod, type BudgetPeriod } from "@/lib/finance";

const updateSchema = z.object({
  amount: z.number().positive().optional(),
  currency: z.string().min(1).max(8).optional(),
  categoryId: z.string().nullish().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { data, has } = await parsePatch(updateSchema, req);

    const existing = await prisma.budget.findFirst({ where: { id, userId: user.sub } });
    if (!existing) throw new ApiError(404, "Budget not found");

    if (data.categoryId) {
      const cat = await prisma.category.findFirst({
        where: { id: data.categoryId, userId: user.sub },
        select: { id: true },
      });
      if (!cat) throw new ApiError(404, "Category not found");
    }

    const budget = await prisma.budget.update({
      where: { id },
      data: {
        ...(has("amount") && { amount: Number(data.amount) }),
        ...(has("currency") && { currency: data.currency }),
        ...(has("categoryId") && { categoryId: data.categoryId ?? null }),
      },
      include: { category: true },
    });

    const spent = await spentInPeriod(
      user.sub,
      budget.period as BudgetPeriod,
      budget.categoryId,
      budget.currency,
    );
    return ok({
      budget: { ...budget, amount: Number(budget.amount), spent },
    });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const existing = await prisma.budget.findFirst({ where: { id, userId: user.sub } });
    if (!existing) throw new ApiError(404, "Budget not found");
    await prisma.budget.delete({ where: { id } });
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
