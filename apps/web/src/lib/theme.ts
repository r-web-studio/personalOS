export type Theme = "light" | "dark" | "system";

export type Accent =
  | "indigo"
  | "emerald"
  | "rose"
  | "amber"
  | "violet"
  | "slate";

export interface ThemeConfig {
  theme: Theme;
  accent: Accent;
}

export const DEFAULT_THEME: ThemeConfig = {
  theme: "system",
  accent: "indigo",
};

export const THEME_STORAGE_KEY = "personal-os-theme";
export const ACCENT_STORAGE_KEY = "personal-os-accent";

export const ACCENT_LABELS: Record<Accent, string> = {
  indigo: "Indigo",
  emerald: "Emerald",
  rose: "Rose",
  amber: "Amber",
  violet: "Violet",
  slate: "Slate",
};

export const ACCENT_DESCRIPTIONS: Record<Accent, string> = {
  indigo: "Calm, focused, professional",
  emerald: "Fresh, balanced, growth-oriented",
  rose: "Warm, energetic, expressive",
  amber: "Bright, optimistic, attention-grabbing",
  violet: "Creative, distinctive, imaginative",
  slate: "Neutral, understated, timeless",
};

export function resolveTheme(theme: Theme): "light" | "dark" {
  if (theme === "system") {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
    }
    return "dark";
  }
  return theme;
}

export function getStoredTheme(): ThemeConfig {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    const accentRaw = localStorage.getItem(ACCENT_STORAGE_KEY);
    const theme = (raw ?? DEFAULT_THEME.theme) as Theme;
    const accent = (accentRaw ?? DEFAULT_THEME.accent) as Accent;
    return { theme, accent };
  } catch {
    return DEFAULT_THEME;
  }
}

export function persistTheme(config: ThemeConfig): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, config.theme);
    localStorage.setItem(ACCENT_STORAGE_KEY, config.accent);
  } catch {
    // storage unavailable
  }
}

export function applyThemeToDocument(config: ThemeConfig): void {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(config.theme);
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.setAttribute("data-accent", config.accent);
  document.documentElement.style.colorScheme = resolved;
}
