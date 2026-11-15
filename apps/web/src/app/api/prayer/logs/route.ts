import { prisma } from "@personal-os/db";
import { getSession } from "@/lib/auth/session";
import { z } from "zod";
import { ok, handleRouteError, requireUser, parseBody } from "@/lib/api";

const prayerLogSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  prayer: z.enum(["FAJR", "SUNRISE", "DHUHR", "ASR", "MAGHRIB", "ISHA"]),
  status: z.enum(["ON_TIME", "LATE", "MISSED"]),
});

function toDbDate(dayKey: string): Date {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * GET /api/prayer/logs — list prayer logs for a date range.
 * Query: from=YYYY-MM-DD&to=YYYY-MM-DD
 */
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) return ok({ logs: [] });

    const url = new URL(req.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");

    const where: { userId: string; date?: { gte?: Date; lte?: Date } } = {
      userId: session.sub,
    };
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = toDbDate(from);
      if (to) where.date.lte = toDbDate(to);
    }

    const logs = await prisma.prayerLog.findMany({
      where,
      orderBy: [{ date: "desc" }, { prayer: "asc" }],
      take: 200,
    });
    return ok({ logs });
  } catch (e) {
    return handleRouteError(e);
  }
}

/**
 * POST /api/prayer/logs — create or update a prayer log entry.
 * Body: { date: "YYYY-MM-DD", prayer: "FAJR", status: "ON_TIME"|"LATE"|"MISSED" }
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(prayerLogSchema, req);
    const date = toDbDate(data.date);

    const log = await prisma.prayerLog.upsert({
      where: {
        userId_date_prayer: {
          userId: user.sub,
          date,
          prayer: data.prayer,
        },
      },
      create: {
        userId: user.sub,
        date,
        prayer: data.prayer,
        status: data.status,
      },
      update: {
        status: data.status,
      },
    });

    return ok({ log }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
