import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@personal-os/db";
import { ok, parseBody, handleRouteError, requireUser } from "@/lib/api";

const categoryCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a hex value like #7C8CF8")
    .nullish(),
  order: z.number().int().min(0).max(9999).optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const categories = await prisma.taskCategory.findMany({
      where: { userId: user.sub },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      include: { _count: { select: { tasks: true } } },
    });
    return ok({ categories });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(categoryCreateSchema, req);
    const category = await prisma.taskCategory.create({
      data: {
        userId: user.sub,
        name: data.name,
        color: data.color ?? null,
        ...(data.order !== undefined && { order: data.order }),
      },
    });
    return ok({ category }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
