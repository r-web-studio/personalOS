import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@personal-os/db";
import { ok, parseBody, handleRouteError, requireUser, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

const categoryUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #7C8CF8")
    .nullish(),
  order: z.number().int().min(0).max(9999).optional(),
});

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const data = await parseBody(categoryUpdateSchema, req);
    const existing = await prisma.taskCategory.findFirst({
      where: { id, userId: user.sub },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Category not found");
    const category = await prisma.taskCategory.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.color !== undefined && { color: data.color }),
        ...(data.order !== undefined && { order: data.order }),
      },
    });
    return ok({ category });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const existing = await prisma.taskCategory.findFirst({
      where: { id, userId: user.sub },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Category not found");
    // Tasks keep existing: Task.categoryId relation is onDelete: SetNull.
    await prisma.taskCategory.delete({ where: { id } });
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
