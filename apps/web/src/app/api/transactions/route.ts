import { prisma } from "@personal-os/db";
import {
  transactionSchema,
  nextDueAfter,
  recurrenceAnchor,
  tashkentDayEnd,
  tashkentDayStart,
} from "@personal-os/core";
import type { Prisma } from "@personal-os/db";
import { ok, parseBody, handleRouteError, requireUser, ApiError } from "@/lib/api";
import { materializeRecurring } from "@/lib/finance";

function shape(t: {
  id: string;
  type: string;
  amount: unknown;
  currency: string;
  occurredAt: Date;
  categoryId: string | null;
  merchant: string | null;
  paymentMethod: string;
  note: string | null;
  recurrenceUnit: string;
  recurrenceInterval: number;
  nextOccurrenceAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  category?: { id: string; name: string; color: string | null } | null;
}) {
  return { ...t, amount: Number(t.amount) };
}

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    await materializeRecurring(user.sub);

    const url = new URL(req.url);
    const p = url.searchParams;
    const take = Math.min(Number(p.get("take") ?? 100) || 100, 200);

    const where: Prisma.TransactionWhereInput = { userId: user.sub };
    const type = p.get("type");
    if (type === "INCOME" || type === "EXPENSE") where.type = type;

    const from = p.get("from");
    const to = p.get("to");
    if (from || to) {
      where.occurredAt = {
        ...(from && { gte: tashkentDayStart(from) }),
        ...(to && { lte: tashkentDayEnd(to) }),
      };
    }
    const categoryId = p.get("categoryId");
    if (categoryId) where.categoryId = categoryId;
    const method = p.get("paymentMethod");
    const METHODS = ["CASH", "CARD", "TRANSFER", "OTHER"] as const;
    if (method && (METHODS as readonly string[]).includes(method)) {
      where.paymentMethod = method as (typeof METHODS)[number];
    }
    const q = p.get("q")?.trim();
    if (q) {
      where.OR = [
        { merchant: { contains: q, mode: "insensitive" } },
        { note: { contains: q, mode: "insensitive" } },
      ];
    }

    const transactions = await prisma.transaction.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      take,
      include: { category: true },
    });
    return ok({ transactions: transactions.map(shape) });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(transactionSchema, req);

    if (data.categoryId) {
      const cat = await prisma.category.findFirst({
        where: { id: data.categoryId, userId: user.sub },
        select: { id: true },
      });
      if (!cat) throw new ApiError(404, "Category not found");
    }

    const now = new Date();
    const occurredAt = new Date(data.occurredAt);
    const amount = Number(data.amount);
    let nextOccurrenceAt: Date | null = null;
    if (data.recurrenceUnit !== "NONE") {
      nextOccurrenceAt =
        (data.nextOccurrenceAt ? new Date(data.nextOccurrenceAt) : null) ??
        nextDueAfter(recurrenceAnchor(occurredAt, now), data.recurrenceUnit, data.recurrenceInterval, []);
    }

    const tx = await prisma.transaction.create({
      data: {
        userId: user.sub,
        type: data.type,
        amount,
        currency: data.currency,
        occurredAt,
        categoryId: data.categoryId ?? null,
        merchant: data.merchant ?? null,
        paymentMethod: data.paymentMethod,
        note: data.note ?? null,
        recurrenceUnit: data.recurrenceUnit,
        recurrenceInterval: data.recurrenceInterval,
        nextOccurrenceAt,
      },
      include: { category: true },
    });
    return ok({ transaction: shape(tx) }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
