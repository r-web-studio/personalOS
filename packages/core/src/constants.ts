export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Food", color: "#E8A87C" },
  { name: "Transport", color: "#7C8CF8" },
  { name: "Education", color: "#6BCB77" },
  { name: "Shopping", color: "#C77DFF" },
  { name: "Bills", color: "#F6C945" },
  { name: "Entertainment", color: "#FF8FA3" },
  { name: "Health", color: "#4DD4C0" },
  { name: "Other", color: "#9AA0A8" },
] as const;

export const DEFAULT_INCOME_CATEGORIES = [
  { name: "Salary", color: "#6BCB77" },
  { name: "Freelance", color: "#7C8CF8" },
  { name: "Business", color: "#C77DFF" },
  { name: "Other", color: "#9AA0A8" },
] as const;

export const DEFAULT_TASK_CATEGORIES = [
  { name: "Work", color: "#7C8CF8" },
  { name: "Personal", color: "#4DD4C0" },
  { name: "Health", color: "#6BCB77" },
  { name: "Study", color: "#F6C945" },
  { name: "Errands", color: "#E8A87C" },
] as const;

export const PRAYER_NAMES = [
  "FAJR",
  "SUNRISE",
  "DHUHR",
  "ASR",
  "MAGHRIB",
  "ISHA",
] as const;
export type PrayerNameKey = (typeof PRAYER_NAMES)[number];

export const PRAYER_DISPLAY_NAMES: Record<PrayerNameKey, string> = {
  FAJR: "Fajr",
  SUNRISE: "Sunrise",
  DHUHR: "Dhuhr",
  ASR: "Asr",
  MAGHRIB: "Maghrib",
  ISHA: "Isha",
};

// AlAdhan calculation method ids (https://aladhan.com/calculation-methods)
export const PRAYER_METHODS = [
  { id: 3, name: "Muslim World League", default: true },
  { id: 1, name: "University of Islamic Sciences, Karachi", default: false },
  { id: 2, name: "Islamic Society of North America (ISNA)", default: false },
  { id: 5, name: "Egyptian General Authority of Survey", default: false },
  { id: 4, name: "Umm Al-Qura University, Makkah", default: false },
  { id: 7, name: "Institute of Geophysics, University of Tehran", default: false },
  { id: 0, name: "Shia Ithna-Ashari (Leva Research Institute)", default: false },
] as const;

export const ASR_MADHHABS = [
  { id: "SHAFI", school: 0, name: "Shafi (standard)" },
  { id: "HANAFI", school: 1, name: "Hanafi" },
] as const;

export const APP_TIMEZONE = "Asia/Tashkent";
export const DEFAULT_CURRENCY = "UZS";
