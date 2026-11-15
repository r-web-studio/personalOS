import { prisma } from "@personal-os/db";
import { z } from "zod";
import { ok, parseBody, handleRouteError, requireUser, ApiError } from "@/lib/api";

const createSchema = z.object({
  name: z.string().trim().min(1).max(50),
  kind: z.enum(["INCOME", "EXPENSE"]),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullish(),
});

function shape(c: { id: string; name: string; kind: string; color: string | null; isSystem: boolean; order: number; _count?: { transactions: number } }) {
  return { id: c.id, name: c.name, kind: c.kind, color: c.color, isSystem: c.isSystem, order: c.order, transactionCount: c._count?.transactions ?? 0 };
}

export async function GET() {
  try {
    const user = await requireUser();
    const categories = await prisma.category.findMany({
      where: { userId: user.sub },
      orderBy: [{ kind: "asc" }, { order: "asc" }, { name: "asc" }],
      include: { _count: { select: { transactions: true } } },
    });
    return ok({ categories: categories.map(shape) });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(createSchema, req);
    const category = await prisma.category.create({
      data: {
        userId: user.sub,
        name: data.name,
        kind: data.kind,
        color: data.color ?? null,
      },
      include: { _count: { select: { transactions: true } } },
    });
    return ok({ category: shape(category) }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
