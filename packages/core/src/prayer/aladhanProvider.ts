// AlAdhan API prayer provider implementation.
// Free, no API key required. Returns prayer times in Asia/Tashkent wall clock.
// Cache key format: "REGIONCODE/CITYCODE" (e.g. "TASHKENT_CITY/tashkent")
// Method 3 = Muslim World League (default); school: 0=Shafi, 1=Hanafi

import { PrayerProvider, PrayerProviderOptions, PrayerLocation, PrayerTimingsResult, PrayerTimings } from "./provider";
import { tashkentParts } from "../dates";

const ALADHAN_API = "https://api.aladhan.com/v1/timings";

export class AladhanProvider {
  readonly name = "AlAdhan API";

  async getDay(
    date: Date,
    location: PrayerLocation,
    options: PrayerProviderOptions,
  ): Promise<PrayerTimingsResult> {
    const { lat, lng, locationKey } = location;
    const methodId = options.methodId;
    const school = options.school;

    const parts = tashkentParts(date);
    const dayStr = String(parts.day).padStart(2, "0");
    const monthStr = String(parts.month).padStart(2, "0");
    const yearStr = String(parts.year);
    const formattedDate = `${dayStr}-${monthStr}-${yearStr}`;

    const url = `${ALADHAN_API}/${formattedDate}?latitude=${lat}&longitude=${lng}&method=${methodId}&school=${school}`;

    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`AlAdhan API error ${resp.status} for ${locationKey}`);
    }
    const data = (await resp.json()) as {
      data?: { timings: Record<string, string> } | null;
    };

    if (!data.data) {
      throw new Error(`AlAdhan API unexpected response for ${locationKey}`);
    }

    const timings = data.data.timings;
    const prayerTimings: PrayerTimings = {
      fajr: this.toTashkentWall(timings.Fajr),
      sunrise: this.toTashkentWall(timings.Sunrise),
      dhuhr: this.toTashkentWall(timings.Dhuhr),
      asr: this.toTashkentWall(timings.Asr),
      maghrib: this.toTashkentWall(timings.Maghrib),
      isha: this.toTashkentWall(timings.Isha),
    };

    const source = `AlAdhan API (Method ${methodId}, School ${school === 0 ? "Shafi" : "Hanafi"})`;

    return {
      timings: prayerTimings,
      source,
      methodId,
      school,
      fetchedAt: new Date(),
    };
  }

  async getMonth(
    year: number,
    month: number, // 1..12
    location: PrayerLocation,
    options: PrayerProviderOptions,
  ): Promise<PrayerTimingsResult[]> {
    const results: PrayerTimingsResult[] = [];
    for (let m = 1; m <= 12; m++) {
      const targetMonth = m;
      const targetYear = year;
      // AlAdhan only supports current year; for past/future we fall back to cached
      try {
        const date = new Date(targetYear, targetMonth - 1, 15); // mid-month
        const result = await this.getDay(date, location, options);
        results.push(result);
      } catch {
        // If a specific month fails, push a stub so callers get 12 entries
        results.push({
          timings: {
            fajr: "--:--",
            sunrise: "--:--",
            dhuhr: "--:--",
            asr: "--:--",
            maghrib: "--:--",
            isha: "--:--",
          },
          source: "AlAdhan API (fallback)",
          methodId: options.methodId,
          school: options.school,
          fetchedAt: new Date(),
        });
      }
    }
    return results;
  }

  private toTashkentWall(timeStr: string): string {
    if (!timeStr) return "--:--";
    const match = timeStr.match(/^(\d{1,2}:\d{2})/);
    return match ? match[1].padStart(5, "0") : timeStr;
  }
}

export const aladhanProvider = new AladhanProvider();