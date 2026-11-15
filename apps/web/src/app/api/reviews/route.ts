import { prisma } from "@personal-os/db";
import { z } from "zod";
import { ok, fail, handleRouteError, requireUser, parseBody } from "@/lib/api";
import { computeMonthlyAutoData } from "@/lib/reviews";
import { tashkentParts } from "@personal-os/core";

const reviewQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
});

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const yearParam = url.searchParams.get("year");
    const monthParam = url.searchParams.get("month");

    if (!yearParam || !monthParam) {
      const reviews = await prisma.monthlyReview.findMany({
        where: { userId: user.sub },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        take: 36,
      });
      return ok({ reviews });
    }

    const { year, month } = reviewQuerySchema.parse({
      year: yearParam,
      month: monthParam,
    });

    let review = await prisma.monthlyReview.findUnique({
      where: {
        userId_year_month: {
          userId: user.sub,
          year,
          month,
        },
      },
    });

    if (!review) {
      const autoData = await computeMonthlyAutoData(user.sub, year, month);
      review = await prisma.monthlyReview.create({
        data: {
          userId: user.sub,
          year,
          month,
          status: "DRAFT",
          autoData: autoData as any,
        },
      });
    }

    return ok({ review });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await parseBody(reviewQuerySchema, req);
    const { year, month } = body;

    const autoData = await computeMonthlyAutoData(user.sub, year, month);

    const review = await prisma.monthlyReview.upsert({
      where: {
        userId_year_month: {
          userId: user.sub,
          year,
          month,
        },
      },
      create: {
        userId: user.sub,
        year,
        month,
        status: "DRAFT",
        autoData: autoData as any,
      },
      update: {
        autoData: autoData as any,
      },
    });

    return ok({ review }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
