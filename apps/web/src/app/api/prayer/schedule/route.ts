import { prisma } from "@personal-os/db";
import { getSession } from "@/lib/auth/session";
import { ok, fail, handleRouteError } from "@/lib/api";
import { tashkentDayKey, tashkentDayStart, tashkentDayEnd } from "@personal-os/core";

function toDbDate(dayKey: string): Date {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * GET /api/prayer/schedule — cached prayer schedules for a date range.
 * Query: from=YYYY-MM-DD&to=YYYY-MM-DD&locationKey=...&methodId=3&school=0
 */
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) return fail(401, "Not authenticated");

    const url = new URL(req.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const locationKey = url.searchParams.get("locationKey") ?? "";
    const methodId = Number(url.searchParams.get("methodId") ?? 3);
    const school = Number(url.searchParams.get("school") ?? 0);

    const where: {
      locationKey?: string;
      methodId?: number;
      school?: number;
      date?: { gte?: Date; lte?: Date };
    } = { methodId, school };
    if (locationKey) where.locationKey = locationKey;
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = toDbDate(from);
      if (to) where.date.lte = toDbDate(to);
    }

    // Without a locationKey, fall back to the user's preferred location from the
    // most recent cached schedule for this method/school.
    if (!locationKey) {
      const latest = await prisma.prayerSchedule.findFirst({
        where: { methodId, school },
        select: { locationKey: true },
        orderBy: { fetchedAt: "desc" },
      });
      if (latest) where.locationKey = latest.locationKey;
    }

    const schedules = await prisma.prayerSchedule.findMany({
      where,
      orderBy: { date: "asc" },
      take: 366,
    });
    return ok({ schedules });
  } catch (e) {
    return handleRouteError(e);
  }
}
