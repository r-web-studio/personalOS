// 14 administrative units of Uzbekistan + curated city/district list.
// Coordinates are city/region-center lat/lng (WGS84), sufficient for prayer-time
// calculation (differences of a few km shift times by ~1 minute).

export interface City {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

export interface Region {
  code: string;
  name: string;
  lat: number;
  lng: number;
  cities: City[];
}

export const UZBEKISTAN_REGIONS: Region[] = [
  {
    code: "KARAKALPAKSTAN",
    name: "Republic of Karakalpakstan",
    lat: 42.46,
    lng: 59.6,
    cities: [
      { code: "nukus", name: "Nukus", lat: 42.46, lng: 59.6 },
      { code: "qongirot", name: "Qo'ng'irot", lat: 41.833, lng: 60.35 },
      { code: "turtkul", name: "Turtkul'", lat: 41.567, lng: 61.017 },
    ],
  },
  {
    code: "ANDIJAN",
    name: "Andijan",
    lat: 40.7821,
    lng: 72.3442,
    cities: [
      { code: "andijan", name: "Andijan", lat: 40.7821, lng: 72.3442 },
      { code: "asaka", name: "Asaka", lat: 40.641, lng: 72.342 },
      { code: "xonobod", name: "Xonobod", lat: 40.817, lng: 72.983 },
      { code: "shahrixon", name: "Shahrixon", lat: 40.717, lng: 72.317 },
    ],
  },
  {
    code: "BUKHARA",
    name: "Bukhara",
    lat: 39.7747,
    lng: 64.4286,
    cities: [
      { code: "bukhara", name: "Bukhara", lat: 39.7747, lng: 64.4286 },
      { code: "kogon", name: "Kogon", lat: 39.75, lng: 64.55 },
      { code: "gijduvon", name: "Gijduvon", lat: 40.067, lng: 64.517 },
      { code: "vobkent", name: "Vobkent", lat: 39.8, lng: 64.217 },
    ],
  },
  {
    code: "JIZZAKH",
    name: "Jizzakh",
    lat: 40.1158,
    lng: 67.8422,
    cities: [
      { code: "jizzakh", name: "Jizzakh", lat: 40.1158, lng: 67.8422 },
      { code: "zafarobod", name: "Zafarobod", lat: 40.467, lng: 67.817 },
    ],
  },
  {
    code: "KASHKADARYA",
    name: "Kashkadarya",
    lat: 38.86,
    lng: 65.79,
    cities: [
      { code: "qarshi", name: "Qarshi", lat: 38.86, lng: 65.79 },
      { code: "shahrisabz", name: "Shahrisabz", lat: 39.0578, lng: 66.8342 },
      { code: "kitob", name: "Kitob", lat: 39.083, lng: 66.883 },
      { code: "guzor", name: "G'uzor", lat: 38.469, lng: 66.214 },
    ],
  },
  {
    code: "NAVOI",
    name: "Navoi",
    lat: 40.0844,
    lng: 65.3792,
    cities: [
      { code: "navoiy", name: "Navoiy", lat: 40.0844, lng: 65.3792 },
      { code: "qiziltepa", name: "Qiziltepa", lat: 40.033, lng: 64.85 },
    ],
  },
  {
    code: "NAMANGAN",
    name: "Namangan",
    lat: 40.9983,
    lng: 71.6726,
    cities: [
      { code: "namangan", name: "Namangan", lat: 40.9983, lng: 71.6726 },
      { code: "chortoq", name: "Chortoq", lat: 41.067, lng: 71.833 },
      { code: "kosonsoy", name: "Kosonsoy", lat: 40.9, lng: 71.6 },
      { code: "uchqorgon", name: "Uchqo'rg'on", lat: 41.117, lng: 72.05 },
    ],
  },
  {
    code: "SAMARKAND",
    name: "Samarkand",
    lat: 39.6542,
    lng: 66.9758,
    cities: [
      { code: "samarkand", name: "Samarkand", lat: 39.6542, lng: 66.9758 },
      { code: "kattakurgan", name: "Kattaqo'rg'on", lat: 39.85, lng: 66.25 },
      { code: "urgut", name: "Urgut", lat: 39.317, lng: 66.983 },
      { code: "jomboy", name: "Jomboy", lat: 39.717, lng: 66.85 },
    ],
  },
  {
    code: "SURKHANDARYA",
    name: "Surkhandarya",
    lat: 37.224,
    lng: 67.278,
    cities: [
      { code: "termez", name: "Termez", lat: 37.224, lng: 67.278 },
      { code: "denov", name: "Denov", lat: 38.25, lng: 67.88 },
      { code: "boysun", name: "Boysun", lat: 38.167, lng: 66.833 },
      { code: "sherobod", name: "Sherobod", lat: 37.667, lng: 67.033 },
    ],
  },
  {
    code: "SYRDARYA",
    name: "Syrdarya",
    lat: 40.4897,
    lng: 68.787,
    cities: [
      { code: "guliston", name: "Guliston", lat: 40.4897, lng: 68.787 },
      { code: "yangiyer", name: "Yangiyer", lat: 40.367, lng: 68.817 },
      { code: "shirin", name: "Shirin", lat: 40.283, lng: 68.817 },
    ],
  },
  {
    code: "TASHKENT_REGION",
    name: "Tashkent Region",
    lat: 41.4689,
    lng: 69.55,
    cities: [
      { code: "chirchiq", name: "Chirchiq", lat: 41.4689, lng: 69.55 },
      { code: "angren", name: "Angren", lat: 41.023, lng: 70.139 },
      { code: "olmaliq", name: "Olmaliq", lat: 40.845, lng: 69.6 },
    ],
  },
  {
    code: "FERGANA",
    name: "Fergana",
    lat: 40.3842,
    lng: 71.787,
    cities: [
      { code: "fergana", name: "Fergana", lat: 40.3842, lng: 71.787 },
      { code: "margilon", name: "Marg'ilon", lat: 40.373, lng: 71.722 },
      { code: "qoqon", name: "Qo'qon", lat: 40.528, lng: 70.938 },
      { code: "quva", name: "Quva", lat: 40.517, lng: 72.067 },
      { code: "quvasoy", name: "Quvasoy", lat: 40.3, lng: 71.983 },
      { code: "rishton", name: "Rishton", lat: 40.35, lng: 71.283 },
    ],
  },
  {
    code: "KHOREZM",
    name: "Khorezm",
    lat: 41.554,
    lng: 60.63,
    cities: [
      { code: "urgentch", name: "Urgench", lat: 41.554, lng: 60.63 },
      { code: "xiva", name: "Xiva", lat: 41.378, lng: 60.433 },
      { code: "xojayli", name: "Xo'jayli", lat: 41.483, lng: 60.817 },
      { code: "qoshkopir", name: "Qo'shko'pir", lat: 41.583, lng: 60.317 },
    ],
  },
  {
    code: "TASHKENT_CITY",
    name: "Tashkent City",
    lat: 41.2995,
    lng: 69.2401,
    cities: [{ code: "tashkent", name: "Tashkent", lat: 41.2995, lng: 69.2401 }],
  },
];

export function findRegion(code: string | null | undefined): Region | undefined {
  if (!code) return undefined;
  return UZBEKISTAN_REGIONS.find((r) => r.code === code);
}

export function findCity(
  regionCode: string | null | undefined,
  cityCode: string | null | undefined,
): { region: Region; city: City } | undefined {
  const region = findRegion(regionCode);
  if (!region || !cityCode) return undefined;
  const city = region.cities.find((c) => c.code === cityCode);
  if (!city) return undefined;
  return { region, city };
}

/** Resolve stored preference to coordinates. Falls back region -> city -> undefined. */
export function resolveLocation(
  regionCode: string | null | undefined,
  cityCode: string | null | undefined,
): { lat: number; lng: number; locationKey: string; label: string } | undefined {
  const match = findCity(regionCode, cityCode);
  if (match) {
    const { region, city } = match;
    return {
      lat: city.lat,
      lng: city.lng,
      locationKey: `${region.code}/${city.code}`,
      label: `${city.name}, ${region.name}`,
    };
  }
  const region = findRegion(regionCode);
  if (region) {
    return {
      lat: region.lat,
      lng: region.lng,
      locationKey: `${region.code}`,
      label: region.name,
    };
  }
  return undefined;
}
