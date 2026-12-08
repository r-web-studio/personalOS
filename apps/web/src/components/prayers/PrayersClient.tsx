"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Check,
  Clock,
  X,
} from "lucide-react";
import {
  PRAYER_NAMES,
  PRAYER_DISPLAY_NAMES,
  type PrayerNameKey,
  addDaysKey,
  hhmmToMinutes,
  minutesToHHMM,
  tashkentDayKey,
} from "@personal-os/core";

type PrayerTimings = {
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
};

type PrayerOverride = { prayer: string; offsetMin: number };
type PrayerLog = { date: string; prayer: string; status: string };

type PrayersClientProps = {
  userId: string;
  regionCode: string | null;
  cityCode: string | null;
  prayerMethodId: number;
  asrMadhhab: string;
  location: { lat: number; lng: number; locationKey: string; label: string };
};

const PRAYER_KEYS: (keyof PrayerTimings)[] = [
  "fajr",
  "sunrise",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
];

export function PrayersClient({
  userId,
  regionCode,
  cityCode,
  prayerMethodId,
  asrMadhhab,
  location,
}: PrayersClientProps) {
  const [timings, setTimings] = useState<PrayerTimings | null>(null);
  const [source, setSource] = useState("");
  const [overrides, setOverrides] = useState<PrayerOverride[]>([]);
  const [logs, setLogs] = useState<PrayerLog[]>([]);
  const [anchor, setAnchor] = useState(() => tashkentDayKey());
  const [fromKey, setFromKey] = useState<string>("");
  const [toKey, setToKey] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [logging, setLogging] = useState<Set<string>>(new Set());

  const school = asrMadhhab === "HANAFI" ? 1 : 0;

  const fetchPrayerTimes = useCallback(async (dayKey?: string, options?: { from?: string; to?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        regionCode: regionCode ?? "",
        cityCode: cityCode ?? "",
        methodId: String(prayerMethodId),
        school: String(school),
      });
      if (options?.from) {
        qs.set("from", options.from);
      }
      if (options?.to) {
        qs.set("to", options.to);
      } else if (dayKey) {
        qs.set("date", dayKey);
      }
      const res = await fetch(`/api/prayer?${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load prayer times");
      const data = (await res.json()) as { timings: PrayerTimings; source: string };
      setTimings(data.timings);
      setSource(data.source ?? "AlAdhan API");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load prayer times");
    } finally {
      setLoading(false);
    }
  }, [regionCode, cityCode, prayerMethodId, school]);

  const fetchOverrides = useCallback(async () => {
    try {
      const res = await fetch("/api/prayer/overrides", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { overrides: PrayerOverride[] };
      setOverrides(data.overrides ?? []);
    } catch {
      // overrides are optional; continue without them
    }
  }, []);

  const fetchLogs = useCallback(async (dayKey: string) => {
    try {
      const qs = new URLSearchParams({ from: dayKey, to: dayKey });
      const res = await fetch(`/api/prayer/logs?${qs}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { logs: PrayerLog[] };
      setLogs(data.logs ?? []);
    } catch {
      // logs are optional
    }
  }, []);

  useEffect(() => {
    fetchPrayerTimes(anchor, { from: fromKey, to: toKey });
    fetchOverrides();
    fetchLogs(anchor);
  }, [anchor, fromKey, toKey, fetchPrayerTimes, fetchOverrides, fetchLogs]);

  const offsetFor = (prayer: string): number =>
    overrides.find((o) => o.prayer === prayer)?.offsetMin ?? 0;

  const corrected = (prayer: keyof PrayerTimings): string => {
    const base = timings?.[prayer] ?? "--:--";
    const off = offsetFor(prayer.toUpperCase());
    if (off === 0) return base;
    const minutes = hhmmToMinutes(base);
    return minutesToHHMM(minutes + off);
  };

  const statusFor = (prayer: string): string | null =>
    logs.find((l) => l.prayer === prayer)?.status ?? null;

  const offsetsHaveCorrections = (): boolean =>
    overrides.some((o) => o.offsetMin !== 0);

  const setOverride = async (prayer: string, offsetMin: number) => {
    setSaving((prev) => new Set([...prev, prayer]));
    try {
      const res = await fetch("/api/prayer/overrides", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prayer, offsetMin }),
      });
      if (!res.ok) throw new Error("Failed to save correction");
      const data = (await res.json()) as { override: PrayerOverride };
      setOverrides((prev) => {
        const idx = prev.findIndex((o) => o.prayer === prayer);
        if (idx === -1) return [...prev, data.override];
        return prev.map((o, i) => (i === idx ? data.override : o));
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save correction");
    } finally {
      setSaving((prev) => {
        const next = new Set(prev);
        next.delete(prayer);
        return next;
      });
    }
  };

  const logPrayer = async (prayer: string, status: string) => {
    const key = `${prayer}:${status}`;
    setLogging((prev) => new Set([...prev, key]));
    try {
      const res = await fetch("/api/prayer/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: anchor, prayer, status }),
      });
      if (!res.ok) throw new Error("Failed to log prayer");
      const data = (await res.json()) as { log: PrayerLog };
      setLogs((prev) => {
        const idx = prev.findIndex((l) => l.prayer === prayer);
        if (idx === -1) return [...prev, data.log];
        return prev.map((l, i) => (i === idx ? data.log : l));
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to log prayer");
    } finally {
      setLogging((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const prevDay = () =>
    setAnchor((a) => addDaysKey(a, -1));
  const nextDay = () =>
    setAnchor((a) => addDaysKey(a, 1));
  const today = () => setAnchor(tashkentDayKey());

  const setFromDate = (value: string) => setFromKey(value);
  const setToDate = (value: string) => setToKey(value);

  if (error) {
    return (
      <div className="card p-5">
        <h2 className="text-sm font-medium text-muted">Prayer times</h2>
        <p className="text-sm text-danger">{error}</p>
        <button
          onClick={() => {
            setError(null);
            fetchPrayerTimes(anchor);
          }}
          className="btn btn-ghost text-xs"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Prayer times</h1>
          <p className="mt-1 text-sm text-muted">
            {location.label} &bull; {anchor}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={prevDay} className="btn btn-ghost" disabled={loading}>
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={today} className="btn btn-ghost">
            Today
          </button>
          <button onClick={nextDay} className="btn btn-ghost" disabled={loading}>
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="flex gap-1">
            <input
              type="text"
              placeholder="From"
              value={fromKey}
              onChange={(e) => setFromKey(e.target.value)}
              className="input btn btn-ghost text-xs w-24"
              disabled={loading}
            />
            <span className="text-xs text-dim">to</span>
            <input
              type="text"
              placeholder="To"
              value={toKey}
              onChange={(e) => setToKey(e.target.value)}
              className="input btn btn-ghost text-xs w-24"
              disabled={loading}
            />
          </div>
          <button
            onClick={() => fetchPrayerTimes(anchor, { from: fromKey, to: toKey })}
            className="btn btn-ghost"
            disabled={loading}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Today's timings */}
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-muted">
          {timings ? (fromKey || toKey ? "Date range prayer times" : "Today’s prayer times") : "Loading prayer times…"}
        </h2>
        {loading && !timings ? (
          <p className="py-2 text-sm text-dim">Fetching prayer times from {location.label}…</p>
        ) : (
          <>
            <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-6">
              {PRAYER_KEYS.map((key) => {
                const label = PRAYER_DISPLAY_NAMES[key.toUpperCase() as PrayerNameKey];
                const base = timings?.[key] ?? "--:--";
                const correctedTime = corrected(key);
                const offset = offsetFor(key.toUpperCase());
                const logged = statusFor(key.toUpperCase());
                const isAdjusted = offset !== 0;
                return (
                  <div key={key} className="p-3 bg-surface-2 border border-border rounded-lg">
                    <p className="text-xs text-dim">{label}</p>
                    <p className="text-sm font-medium text-ink">
                      {correctedTime}{isAdjusted ? " *" : ""}
                    </p>
                    <p className="text-[10px] text-dim">
                      {base}{isAdjusted ? ` (+${offset}m)` : ""}
                    </p>
                    <div className="mt-2 flex gap-1">
                      {["ON_TIME", "LATE", "MISSED"].map((s) => (
                        <button
                          key={s}
                          onClick={() => logPrayer(key.toUpperCase(), s)}
                          disabled={logging.has(`${key.toUpperCase()}:${s}`)}
                          className={`px-2 py-0.5 text-xs rounded border ${
                            logged === s
                              ? "bg-accent text-[#101114] border-accent"
                              : "bg-transparent border-border text-dim hover:border-border-strong"
                          }`}
                        >
                          {s === "ON_TIME" ? <Check className="w-3 h-3" /> : s === "LATE" ? (
                            <Clock className="w-3 h-3" />
                          ) : (
                            <X className="w-3 h-3" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            {source && (
              <p className="mt-3 text-xs text-dim">
                Source: {source}{" "}
                {timings && offsetsHaveCorrections() ? " • * = manually adjusted" : ""}
              </p>
            )}
          </>
        )}
      </section>

      {/* Manual corrections */}
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-muted">Manual corrections</h2>
        <p className="mb-3 text-sm text-dim">
          Apply a per-prayer minute offset (positive or negative) that is saved
          to your profile and shown above with a *.
        </p>
        <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-6">
          {PRAYER_KEYS.map((key) => {
            const off = offsetFor(key.toUpperCase());
            return (
              <div key={key} className="p-3 bg-surface-2 border border-border rounded-lg">
                <p className="text-xs text-dim">{PRAYER_DISPLAY_NAMES[key.toUpperCase() as PrayerNameKey]}</p>
                <input
                  type="number"
                  min={-180}
                  max={180}
                  value={off}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) setOverride(key.toUpperCase(), v);
                  }}
                  className="input w-full text-xs"
                  disabled={saving.has(key.toUpperCase())}
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Prayer log */}
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-muted">Prayer log ({anchor})</h2>
        {logs.length === 0 ? (
          <p className="py-2 text-sm text-dim">
            No prayer log entries for this day. Tap a status above to log one.
          </p>
        ) : (
          <div className="space-y-1">
            {PRAYER_KEYS.map((key) => {
              const logged = logs.find((l) => l.prayer === key.toUpperCase());
              return (
                <div
                  key={key}
                  className="flex items-center justify-between p-2 bg-surface-2 rounded border border-border"
                >
                  <span className="text-sm text-dim">{PRAYER_DISPLAY_NAMES[key.toUpperCase() as PrayerNameKey]}</span>
                  <span className={`text-xs font-medium ${
                    logged?.status === "ON_TIME"
                      ? "text-success"
                      : logged?.status === "LATE"
                      ? "text-warning"
                      : "text-dim"
                  }`}>
                    {logged?.status ?? "—"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <p className="text-xs text-dim">
        Times are calculated by the AlAdhan API for {location.label} and cached
        in your database. Manual corrections are stored per user, per prayer.
      </p>
    </div>
  );
}
