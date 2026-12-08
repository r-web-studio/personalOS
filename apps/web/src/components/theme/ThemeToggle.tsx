"use client";

import { useEffect, useState } from "react";
import { Sun, Moon, Star } from "lucide-react";
import { useTheme } from "./ThemeProvider";

const TOUCH_TARGET = 44;

export function ThemeToggle() {
  const { config, resolved, toggleTheme, setTheme } = useTheme();
  const [pressed, setPressed] = useState(false);

  const isDark = resolved === "dark";
  const isSystem = config.theme === "system";

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleTheme();
    }
  }

  return (
    <button
      onClick={toggleTheme}
      onKeyDown={handleKeyDown}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      onTouchStart={() => setPressed(true)}
      onTouchEnd={() => setPressed(false)}
      role="switch"
      aria-checked={isDark}
        aria-label={
          isSystem
            ? "Use system theme (currently " + resolved + " mode)"
            : isDark
              ? "Switch to light mode"
              : "Switch to dark mode"
        }
      className={
        "relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent " +
        "transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 " +
        "focus-visible:ring-accent focus-visible:ring-offset-2 " +
        (pressed ? "opacity-90 scale-95" : "") +
        " disabled:opacity-50 disabled:pointer-events-none"
      }
    >
      <span className="sr-only">{isDark ? "Dark mode" : "Light mode"}</span>

      {/* Background track: moon (dark) on left, sun (light) on right */}
      <span className="absolute inset-0 flex items-center justify-between px-1.5">
        {/* Moon icon - shown when in light mode (target state is dark) */}
        <Moon
          size={14}
          className={
            "text-muted transition-opacity duration-200 " +
            (isDark ? "opacity-0" : "opacity-100")
          }
        />
        <Sun
          size={14}
          className={
            "text-accent transition-opacity duration-200 " +
            (isDark ? "opacity-100" : "opacity-0")
          }
        />
      </span>

      {/* Thumb: animates left (moon/night) or right (sun/day) */}
      <span
        className={
          "pointer-events-none relative block h-5 w-5 rounded-full bg-surface-2 border border-border " +
          "shadow-sm transition-transform duration-250 ease-out " +
          (isDark
            ? "translate-x-4" // night position (left)
            : "translate-x-0") // day position (right)
        }
      >
        {/* Decorative star on the thumb when dark */}
        {isDark && (
          <Star size={10} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-accent opacity-80" />
        )}
      </span>

      {/* System indicator dot when using system preference */}
      {isSystem && (
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200">
          <div className="h-1 w-1 rounded-full bg-ink" />
        </span>
      )}
    </button>
  );
}
