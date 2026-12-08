import { describe, expect, it, vi } from "vitest";
import type {
  PrayerLocation,
  PrayerProvider,
  PrayerProviderOptions,
} from "./provider";
import { aladhanProvider } from "./aladhanProvider";

const location: PrayerLocation = {
  lat: 41.2995,
  lng: 69.2401,
  locationKey: "TASHKENT_CITY/tashkent",
};

const options: PrayerProviderOptions = { methodId: 3, school: 1 };

const timings = {
  fajr: "05:26",
  sunrise: "06:55",
  dhuhr: "12:14",
  asr: "15:02",
  maghrib: "17:31",
  isha: "18:55",
};

describe("PrayerProvider contract", () => {
  it("is implementable by a simple mock provider", async () => {
    const provider: PrayerProvider = {
      name: "mock",
      async getDay(date, loc, opts) {
        return {
          timings,
          source: `mock (${opts.methodId}/${opts.school}) @ ${loc.locationKey} on ${date.toISOString()}`,
          methodId: opts.methodId,
          school: opts.school,
          fetchedAt: new Date("2026-11-06T00:00:00Z"),
        };
      },
      async getMonth() {
        return [];
      },
    };

    expect(provider.name).toBe("mock");
    const result = await provider.getDay(new Date("2026-11-06T12:00:00Z"), location, options);
    expect(result.timings).toEqual(timings);
    expect(result.methodId).toBe(3);
    expect(result.school).toBe(1);
    expect(result.source).toContain("TASHKENT_CITY/tashkent");
    expect(await provider.getMonth(2026, 11, location, options)).toEqual([]);
  });
});

describe("AladhanProvider", () => {
  it("has correct provider name", () => {
    expect(aladhanProvider.name).toBe("AlAdhan API");
  });

  it("formats source string with method and school", async () => {
    // Mock global fetch to test AladhanProvider logic without network dependence
    const mockResponse = {
      code: 200,
      status: "OK",
      data: {
        timings: {
          Fajr: "05:30 (TMT)",
          Sunrise: "06:58 (TMT)",
          Dhuhr: "12:15 (TMT)",
          Asr: "15:05 (TMT)",
          Sunset: "17:30 (TMT)",
          Maghrib: "17:30 (TMT)",
          Isha: "18:58 (TMT)",
        },
      },
    };

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    }) as any;

    try {
      const res = await aladhanProvider.getDay(new Date("2026-11-08T12:00:00Z"), location, {
        methodId: 3,
        school: 1,
      });

      expect(res.source).toBe("AlAdhan API (Method 3, School Hanafi)");
      expect(res.timings.fajr).toBe("05:30");
      expect(res.timings.dhuhr).toBe("12:15");
      expect(res.timings.asr).toBe("15:05");
      expect(res.timings.maghrib).toBe("17:30");
      expect(res.timings.isha).toBe("18:58");
      expect(res.methodId).toBe(3);
      expect(res.school).toBe(1);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("handles school Shafi correctly in source string", async () => {
    const mockResponse = {
      code: 200,
      status: "OK",
      data: {
        timings: {
          Fajr: "05:30",
          Sunrise: "06:58",
          Dhuhr: "12:15",
          Asr: "14:50",
          Maghrib: "17:30",
          Isha: "18:58",
        },
      },
    };

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    }) as any;

    try {
      const res = await aladhanProvider.getDay(new Date("2026-11-08T12:00:00Z"), location, {
        methodId: 3,
        school: 0,
      });

      expect(res.source).toBe("AlAdhan API (Method 3, School Shafi)");
      expect(res.school).toBe(0);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("getMonth fetches the requested month's calendar", async () => {
    const mockResponse = {
      code: 200,
      status: "OK",
      data: [
        {
          timings: {
            Fajr: "05:30 (TMT)",
            Sunrise: "06:58 (TMT)",
            Dhuhr: "12:15 (TMT)",
            Asr: "15:05 (TMT)",
            Maghrib: "17:30 (TMT)",
            Isha: "18:58 (TMT)",
          },
        },
        {
          timings: {
            Fajr: "05:31 (TMT)",
            Sunrise: "06:59 (TMT)",
            Dhuhr: "12:15 (TMT)",
            Asr: "15:05 (TMT)",
            Maghrib: "17:30 (TMT)",
            Isha: "18:58 (TMT)",
          },
        },
      ],
    };

    const originalFetch = global.fetch;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });
    global.fetch = fetchMock as any;

    try {
      const result = await aladhanProvider.getMonth(2026, 11, location, options);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toContain("/calendar/2026/11");
      expect(result).toHaveLength(2);
      expect(result[0].timings.fajr).toBe("05:30");
      expect(result[1].timings.fajr).toBe("05:31");
      expect(result.every((r) => r.methodId === 3 && r.school === 1)).toBe(true);
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("throws descriptive error when API returns failure", async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
    }) as any;

    try {
      await expect(
        aladhanProvider.getDay(new Date("2026-11-08T12:00:00Z"), location, options)
      ).rejects.toThrow("AlAdhan API error 500 for TASHKENT_CITY/tashkent");
    } finally {
      global.fetch = originalFetch;
    }
  });
});
