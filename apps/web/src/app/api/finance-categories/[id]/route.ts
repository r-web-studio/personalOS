import { prisma } from "@personal-os/db";
import { z } from "zod";
import { ok, parsePatch, handleRouteError, requireUser, ApiError } from "@/lib/api";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullish()
    .optional(),
  order: z.number().int().min(0).max(999).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { data, has } = await parsePatch(updateSchema, req);

    const existing = await prisma.category.findFirst({ where: { id, userId: user.sub } });
    if (!existing) throw new ApiError(404, "Category not found");

    const category = await prisma.category.update({
      where: { id },
      data: {
        ...(has("name") && { name: data.name }),
        ...(has("color") && { color: data.color ?? null }),
        ...(has("order") && { order: data.order }),
      },
      include: { _count: { select: { transactions: true } } },
    });
    return ok({
      category: {
        id: category.id,
        name: category.name,
        kind: category.kind,
        color: category.color,
        isSystem: category.isSystem,
        order: category.order,
        transactionCount: category._count.transactions,
      },
    });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const existing = await prisma.category.findFirst({ where: { id, userId: user.sub } });
    if (!existing) throw new ApiError(404, "Category not found");
    await prisma.category.delete({ where: { id } });
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
