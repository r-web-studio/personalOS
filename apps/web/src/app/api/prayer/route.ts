import { prisma } from "@personal-os/db";
import { getSession } from "@/lib/auth/session";
import {
  aladhanProvider,
  type PrayerProviderOptions,
  resolveLocation,
  tashkentDayKey,
} from "@personal-os/core";
import { ok, fail, handleRouteError } from "@/lib/api";

const DEFAULT_METHOD_ID = 3; // Muslim World League
const DEFAULT_SCHOOL = 0; // Shafi

export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return fail(401, "Not authenticated");
    }

    const url = new URL(req.url);
    const dateParam = url.searchParams.get("date");
    const reqRegionCode = url.searchParams.get("regionCode");
    const reqCityCode = url.searchParams.get("cityCode");
    const reqMethodId = url.searchParams.get("methodId");
    const reqSchool = url.searchParams.get("school");

    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: {
        preferences: {
          select: {
            regionCode: true,
            cityCode: true,
            prayerMethodId: true,
            asrMadhhab: true,
          },
        },
      },
    });

    const regionCode = reqRegionCode || user?.preferences?.regionCode;
    const cityCode = reqCityCode || user?.preferences?.cityCode;
    const methodId = reqMethodId ? Number(reqMethodId) : (user?.preferences?.prayerMethodId ?? DEFAULT_METHOD_ID);
    const school =
      reqSchool !== null && reqSchool !== undefined && reqSchool !== ""
        ? Number(reqSchool)
        : (user?.preferences?.asrMadhhab === "HANAFI" ? 1 : DEFAULT_SCHOOL);

    const options: PrayerProviderOptions = { methodId, school };

    // Resolve location: prefer user preference, fall back to Tashkent City
    let locationKey: string;
    let lat: number;
    let lng: number;

    const locationResult = regionCode && cityCode ? resolveLocation(regionCode, cityCode) : null;
    if (locationResult) {
      lat = locationResult.lat;
      lng = locationResult.lng;
      locationKey = locationResult.locationKey;
    } else {
      const fallback = resolveLocation("TASHKENT_CITY", "tashkent")!;
      lat = fallback.lat;
      lng = fallback.lng;
      locationKey = fallback.locationKey;
    }

    const location = { lat, lng, locationKey };

    // Determine target date
    const dayKey = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : tashkentDayKey();
    const [y, m, d] = dayKey.split("-").map(Number);
    const dbDate = new Date(Date.UTC(y, m - 1, d));

    // 1. Check DB cache first
    const cached = await prisma.prayerSchedule.findUnique({
      where: {
        locationKey_date_methodId_school: {
          locationKey,
          date: dbDate,
          methodId,
          school,
        },
      },
    });

    if (cached) {
      return ok({
        timings: {
          fajr: cached.fajr,
          sunrise: cached.sunrise,
          dhuhr: cached.dhuhr,
          asr: cached.asr,
          maghrib: cached.maghrib,
          isha: cached.isha,
        },
        source: `${cached.source} (cached)`,
        cached: true,
      });
    }

    // 2. Fetch from AlAdhan provider
    try {
      const targetDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      const provider = aladhanProvider;
      const result = await provider.getDay(targetDate, location, options);

      // Cache in DB
      await prisma.prayerSchedule.upsert({
        where: {
          locationKey_date_methodId_school: {
            locationKey,
            date: dbDate,
            methodId,
            school,
          },
        },
        create: {
          locationKey,
          date: dbDate,
          methodId,
          school,
          ...result.timings,
          source: result.source,
          rawPayload: JSON.stringify(result),
          fetchedAt: result.fetchedAt,
        },
        update: {
          ...result.timings,
          source: result.source,
          rawPayload: JSON.stringify(result),
          fetchedAt: result.fetchedAt,
        },
      });

      return ok({ timings: result.timings, source: result.source, cached: false });
    } catch (providerError) {
      // If provider failed but there is ANY cached schedule for this location
      const stale = await prisma.prayerSchedule.findFirst({
        where: { locationKey, methodId, school },
        orderBy: { fetchedAt: "desc" },
      });

      if (stale) {
        return ok({
          timings: {
            fajr: stale.fajr,
            sunrise: stale.sunrise,
            dhuhr: stale.dhuhr,
            asr: stale.asr,
            maghrib: stale.maghrib,
            isha: stale.isha,
          },
          source: `${stale.source} (stale fallback)`,
          cached: true,
          stale: true,
        });
      }

      throw providerError;
    }
  } catch (e) {
    return handleRouteError(e);
  }
}
