import { prisma } from "@personal-os/db";
import { z } from "zod";
import { ok, fail, handleRouteError, requireUser, parsePatch, ApiError } from "@/lib/api";

const reviewPatchSchema = z.object({
  status: z.enum(["DRAFT", "COMPLETED"]).optional(),
  achievements: z.string().max(4000).nullish(),
  unfinishedGoals: z.string().max(4000).nullish(),
  habitsSummary: z.string().max(4000).nullish(),
  reflection: z.string().max(4000).nullish(),
  nextMonthGoals: z.string().max(4000).nullish(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const review = await prisma.monthlyReview.findFirst({
      where: { id, userId: user.sub },
    });

    if (!review) throw new ApiError(404, "Review not found");
    return ok({ review });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function PATCH(req: Request, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const existing = await prisma.monthlyReview.findFirst({
      where: { id, userId: user.sub },
    });
    if (!existing) throw new ApiError(404, "Review not found");

    const { data, has } = await parsePatch(reviewPatchSchema, req);

    const updateData: Record<string, unknown> = {};
    if (has("status") && data.status !== undefined) updateData.status = data.status;
    if (has("achievements")) updateData.achievements = data.achievements ?? null;
    if (has("unfinishedGoals")) updateData.unfinishedGoals = data.unfinishedGoals ?? null;
    if (has("habitsSummary")) updateData.habitsSummary = data.habitsSummary ?? null;
    if (has("reflection")) updateData.reflection = data.reflection ?? null;
    if (has("nextMonthGoals")) updateData.nextMonthGoals = data.nextMonthGoals ?? null;

    const review = await prisma.monthlyReview.update({
      where: { id },
      data: updateData,
    });

    return ok({ review });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(_req: Request, { params }: RouteParams) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const existing = await prisma.monthlyReview.findFirst({
      where: { id, userId: user.sub },
    });
    if (!existing) throw new ApiError(404, "Review not found");

    await prisma.monthlyReview.delete({ where: { id } });
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
