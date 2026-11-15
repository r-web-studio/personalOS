import { describe, expect, it } from "vitest";
import {
  UZBEKISTAN_REGIONS,
  findCity,
  findRegion,
  resolveLocation,
} from "./uzbekistan";

describe("UZBEKISTAN_REGIONS", () => {
  it("has 14 administrative units", () => {
    expect(UZBEKISTAN_REGIONS).toHaveLength(14);
  });

  it("has unique region codes and every region has cities", () => {
    const codes = UZBEKISTAN_REGIONS.map((r) => r.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const region of UZBEKISTAN_REGIONS) {
      expect(region.cities.length).toBeGreaterThan(0);
    }
  });

  it("has unique city codes within each region", () => {
    for (const region of UZBEKISTAN_REGIONS) {
      const cityCodes = region.cities.map((c) => c.code);
      expect(new Set(cityCodes).size).toBe(cityCodes.length);
    }
  });

  it("has plausible coordinates inside Uzbekistan bounds", () => {
    for (const region of UZBEKISTAN_REGIONS) {
      expect(region.lat).toBeGreaterThan(37);
      expect(region.lat).toBeLessThan(46);
      expect(region.lng).toBeGreaterThan(56);
      expect(region.lng).toBeLessThan(74);
      for (const city of region.cities) {
        expect(city.lat).toBeGreaterThan(37);
        expect(city.lat).toBeLessThan(46);
        expect(city.lng).toBeGreaterThan(56);
        expect(city.lng).toBeLessThan(74);
      }
    }
  });
});

describe("findRegion / findCity", () => {
  it("finds known regions", () => {
    expect(findRegion("TASHKENT_CITY")?.name).toBe("Tashkent City");
    expect(findRegion(null)).toBeUndefined();
    expect(findRegion("NOWHERE")).toBeUndefined();
  });

  it("finds cities only inside the given region", () => {
    expect(findCity("TASHKENT_CITY", "tashkent")?.city.name).toBe("Tashkent");
    expect(findCity("TASHKENT_CITY", "samarkand")).toBeUndefined();
    expect(findCity("NOWHERE", "tashkent")).toBeUndefined();
    expect(findCity("TASHKENT_CITY", null)).toBeUndefined();
  });
});

describe("resolveLocation", () => {
  it("prefers city coordinates when both codes are valid", () => {
    const resolved = resolveLocation("SAMARKAND", "samarkand");
    expect(resolved).toEqual({
      lat: 39.6542,
      lng: 66.9758,
      locationKey: "SAMARKAND/samarkand",
      label: "Samarkand, Samarkand",
    });
  });

  it("falls back to region coordinates", () => {
    const resolved = resolveLocation("BUKHARA", null);
    expect(resolved).toEqual({
      lat: 39.7747,
      lng: 64.4286,
      locationKey: "BUKHARA",
      label: "Bukhara",
    });
  });

  it("returns undefined when nothing resolves", () => {
    expect(resolveLocation(null, null)).toBeUndefined();
    expect(resolveLocation("NOPE", "nope")).toBeUndefined();
  });
});
