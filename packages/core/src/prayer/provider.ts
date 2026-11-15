// Prayer provider abstraction. Implementations must never fabricate times:
// if the provider fails, the caller serves cached data with a stale flag.

export interface PrayerTimings {
  fajr: string; // "HH:MM" Asia/Tashkent wall clock
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
}

export interface PrayerTimingsResult {
  timings: PrayerTimings;
  /** Human-readable source, shown in UI attribution, e.g. "AlAdhan API (Muslim World League)" */
  source: string;
  methodId: number;
  school: number;
  fetchedAt: Date;
}

export interface PrayerLocation {
  lat: number;
  lng: number;
  /** Cache key, e.g. "TASHKENT_CITY/tashkent" */
  locationKey: string;
}

export interface PrayerProviderOptions {
  methodId: number; // calculation method
  school: number; // 0 = Shafi, 1 = Hanafi
}

export interface PrayerProvider {
  readonly name: string;
  /** Daily timings for one date (Asia/Tashkent). Throws on provider failure. */
  getDay(
    date: Date, // any instant within the target day
    location: PrayerLocation,
    options: PrayerProviderOptions,
  ): Promise<PrayerTimingsResult>;
  /** Full month of timings. Throws on provider failure. */
  getMonth(
    year: number,
    month: number, // 1..12
    location: PrayerLocation,
    options: PrayerProviderOptions,
  ): Promise<PrayerTimingsResult[]>;
}
