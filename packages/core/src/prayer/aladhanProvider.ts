// AlAdhan API prayer provider implementation.
// Free, no API key required. Returns prayer times in Asia/Tashkent wall clock.
// Cache key format: "REGIONCODE/CITYCODE" (e.g. "TASHKENT_CITY/tashkent")
// Method 3 = Muslim World League (default); school: 0=Shafi, 1=Hanafi

import { PrayerProvider, PrayerProviderOptions, PrayerLocation, PrayerTimingsResult, PrayerTimings } from "./provider";
import { tashkentParts } from "../dates";

const ALADHAN_API = "https://api.aladhan.com/v1/timings";
const ALADHAN_CALENDAR_API = "https://api.aladhan.com/v1/calendar";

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
    const { lat, lng, locationKey } = location;
    const methodId = options.methodId;
    const school = options.school;

    const url = `${ALADHAN_CALENDAR_API}/${year}/${month}?latitude=${lat}&longitude=${lng}&method=${methodId}&school=${school}`;

    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`AlAdhan API error ${resp.status} for ${locationKey}`);
    }
    const data = (await resp.json()) as {
      data?: Array<{ timings: Record<string, string> }> | null;
    };

    if (!Array.isArray(data.data) || data.data.length === 0) {
      throw new Error(`AlAdhan API unexpected response for ${locationKey}`);
    }

    const source = `AlAdhan API (Method ${methodId}, School ${school === 0 ? "Shafi" : "Hanafi"})`;
    const fetchedAt = new Date();

    return data.data.map((day) => ({
      timings: {
        fajr: this.toTashkentWall(day.timings.Fajr),
        sunrise: this.toTashkentWall(day.timings.Sunrise),
        dhuhr: this.toTashkentWall(day.timings.Dhuhr),
        asr: this.toTashkentWall(day.timings.Asr),
        maghrib: this.toTashkentWall(day.timings.Maghrib),
        isha: this.toTashkentWall(day.timings.Isha),
      },
      source,
      methodId,
      school,
      fetchedAt,
    }));
  }

  private toTashkentWall(timeStr: string): string {
    if (!timeStr) return "--:--";
    const match = timeStr.match(/^(\d{1,2}:\d{2})/);
    return match ? match[1].padStart(5, "0") : timeStr;
  }
}

export const aladhanProvider = new AladhanProvider();