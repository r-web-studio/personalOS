import { prisma } from "@personal-os/db";
import { getSession } from "@/lib/auth/session";
import { resolveLocation, tashkentDayKey } from "@personal-os/core";
import { PrayersClient } from "@/components/prayers/PrayersClient";

export const dynamic = "force-dynamic";

export default async function PrayersPage() {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      preferences: {
        select: {
          regionCode: true,
          cityCode: true,
          prayerMethodId: true,
          asrMadhhab: true,
          prayerNotifications: true,
          prayerLeadMinutes: true,
        },
      },
    },
  });

  const prefs = user?.preferences;
  const location = resolveLocation(prefs?.regionCode, prefs?.cityCode) ?? {
    lat: 41.2995,
    lng: 69.2401,
    locationKey: "TASHKENT_CITY/tashkent",
    label: "Tashkent City",
  };

  return (
    <PrayersClient
      userId={session.sub}
      regionCode={prefs?.regionCode ?? null}
      cityCode={prefs?.cityCode ?? null}
      prayerMethodId={prefs?.prayerMethodId ?? 3}
      asrMadhhab={prefs?.asrMadhhab ?? "SHAFI"}
      location={location}
    />
  );
}
