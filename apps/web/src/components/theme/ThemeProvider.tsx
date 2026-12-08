"use client";

import { useEffect, useState, useCallback, createContext, useContext } from "react";
import type { ThemeConfig, Theme } from "@/lib/theme";
import {
  DEFAULT_THEME,
  getStoredTheme,
  persistTheme,
  applyThemeToDocument,
  resolveTheme,
} from "@/lib/theme";

const ThemeContext = createContext<{
  config: ThemeConfig;
  setTheme: (theme: Theme) => void;
  setAccent: (accent: string) => void;
  resolved: "light" | "dark";
  toggleTheme: () => void;
} | null>(null);

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [config, setConfig] = useState<ThemeConfig>(DEFAULT_THEME);
  const [resolved, setResolved] = useState<"light" | "dark">("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = getStoredTheme();
    setConfig(stored);
    const resolvedValue = resolveTheme(stored.theme);
    setResolved(resolvedValue);
    applyThemeToDocument(stored);

    const media = window.matchMedia("(prefers-color-scheme: light)");
    const handler = () => {
      if (config.theme === "system") {
        const next = resolveTheme("system");
        setResolved(next);
        applyThemeToDocument({ ...config, theme: "system" });
      }
    };
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, [config.theme]);

  const setTheme = useCallback((theme: Theme) => {
    const next: ThemeConfig = { ...config, theme };
    setConfig(next);
    persistTheme(next);
    const resolvedValue = resolveTheme(theme);
    setResolved(resolvedValue);
    applyThemeToDocument(next);
  }, [config]);

  const setAccent = useCallback((accent: string) => {
    const next: ThemeConfig = { ...config, accent: accent as ThemeConfig["accent"] };
    setConfig(next);
    persistTheme(next);
    applyThemeToDocument(next);
  }, [config]);

  const toggleTheme = useCallback(() => {
    const next: Theme =
      config.theme === "light" ? "dark" : config.theme === "dark" ? "light" : "dark";
    setTheme(next);
  }, [config.theme, setTheme]);

  if (!mounted) {
    return null;
  }

  return (
    <ThemeContext.Provider
      value={{ config, setTheme, setAccent, resolved, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
