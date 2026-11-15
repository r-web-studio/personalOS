import { prisma } from "@personal-os/db";
import { transactionSchema, nextDueAfter, recurrenceAnchor } from "@personal-os/core";
import { ok, parsePatch, handleRouteError, requireUser, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { data, has } = await parsePatch(transactionSchema.partial(), req);

    const existing = await prisma.transaction.findFirst({
      where: { id, userId: user.sub },
    });
    if (!existing) throw new ApiError(404, "Transaction not found");

    if (data.categoryId) {
      const cat = await prisma.category.findFirst({
        where: { id: data.categoryId, userId: user.sub },
        select: { id: true },
      });
      if (!cat) throw new ApiError(404, "Category not found");
    }

    const recurrenceTouched = has("recurrenceUnit") || has("recurrenceInterval");
    const unit = has("recurrenceUnit") ? data.recurrenceUnit ?? "NONE" : existing.recurrenceUnit;
    const interval = has("recurrenceInterval")
      ? data.recurrenceInterval ?? 1
      : existing.recurrenceInterval;
    const occurredAt = has("occurredAt") && data.occurredAt ? new Date(data.occurredAt) : existing.occurredAt;
    const now = new Date();

    let nextOccurrenceAt: Date | null = existing.nextOccurrenceAt;
    if (has("nextOccurrenceAt")) {
      nextOccurrenceAt = data.nextOccurrenceAt ? new Date(data.nextOccurrenceAt) : null;
    } else if (recurrenceTouched) {
      nextOccurrenceAt =
        unit === "NONE"
          ? null
          : nextDueAfter(recurrenceAnchor(occurredAt, now), unit, interval, []);
    } else if (unit !== "NONE" && has("occurredAt")) {
      nextOccurrenceAt = nextDueAfter(recurrenceAnchor(occurredAt, now), unit, interval, []);
    }

    const tx = await prisma.transaction.update({
      where: { id },
      data: {
        ...(has("type") && { type: data.type }),
        ...(has("amount") && { amount: Number(data.amount) }),
        ...(has("currency") && { currency: data.currency }),
        ...(has("occurredAt") && { occurredAt: new Date(data.occurredAt!) }),
        ...(has("categoryId") && { categoryId: data.categoryId ?? null }),
        ...(has("merchant") && { merchant: data.merchant ?? null }),
        ...(has("paymentMethod") && { paymentMethod: data.paymentMethod }),
        ...(has("note") && { note: data.note ?? null }),
        ...(recurrenceTouched && { recurrenceUnit: unit, recurrenceInterval: interval }),
        ...(has("nextOccurrenceAt") || recurrenceTouched || (unit !== "NONE" && has("occurredAt"))
          ? { nextOccurrenceAt }
          : {}),
      },
      include: { category: true },
    });
    return ok({ transaction: { ...tx, amount: Number(tx.amount) } });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const existing = await prisma.transaction.findFirst({
      where: { id, userId: user.sub },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Transaction not found");
    await prisma.transaction.delete({ where: { id } });
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
