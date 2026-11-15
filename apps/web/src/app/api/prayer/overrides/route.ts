import { prisma } from "@personal-os/db";
import { getSession } from "@/lib/auth/session";
import { z } from "zod";
import { ok, handleRouteError, requireUser, parsePatch, ApiError } from "@/lib/api";

const prayerNameSchema = z.enum(["FAJR", "SUNRISE", "DHUHR", "ASR", "MAGHRIB", "ISHA"]);

const overridePatchSchema = z.object({
  prayer: prayerNameSchema,
  offsetMin: z.number().int().min(-180).max(180),
});

/**
 * GET /api/prayer/overrides — list the user's manual per-prayer minute corrections.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const overrides = await prisma.prayerTimeOverride.findMany({
      where: { userId: user.sub },
      select: { prayer: true, offsetMin: true },
    });
    return ok({ overrides });
  } catch (e) {
    return handleRouteError(e);
  }
}

/**
 * PATCH /api/prayer/overrides — upsert a manual correction for one prayer.
 * Body: { prayer: "FAJR" | ..., offsetMin: number }
 */
export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const { data, has } = await parsePatch(overridePatchSchema, req);

    if (!has("prayer")) throw new ApiError(400, "prayer is required");
    if (!has("offsetMin")) throw new ApiError(400, "offsetMin is required");

    const existing = await prisma.prayerTimeOverride.findFirst({
      where: { userId: user.sub, prayer: data.prayer },
    });

    let override;
    if (existing) {
      override = await prisma.prayerTimeOverride.update({
        where: { id: existing.id },
        data: { offsetMin: data.offsetMin },
      });
    } else {
      override = await prisma.prayerTimeOverride.create({
        data: { userId: user.sub, prayer: data.prayer, offsetMin: data.offsetMin },
      });
    }

    return ok({ override });
  } catch (e) {
    return handleRouteError(e);
  }
}
