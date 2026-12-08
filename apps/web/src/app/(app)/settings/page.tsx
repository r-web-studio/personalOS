"use client";

import { useEffect, useState } from "react";
import { UZBEKISTAN_REGIONS, PRAYER_METHODS, ASR_MADHHABS } from "@personal-os/core";
import { useTheme } from "@/components/theme/ThemeProvider";
import type { Theme, Accent } from "@/lib/theme";
import { ACCENT_DESCRIPTIONS } from "@/lib/theme";
import { Sun, Moon, Monitor, Palette } from "lucide-react";

type PrayerTimings = {
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
};

type Prefs = {
  name?: string | null;
  language?: string;
  currency?: string;
  timezone?: string;
  regionCode?: string | null;
  cityCode?: string | null;
  prayerMethodId?: number;
  asrMadhhab?: string;
  prayerNotifications?: boolean;
  prayerLeadMinutes?: number;
  dailyAgendaEnabled?: boolean;
  dailyAgendaTime?: string;
  taskRemindersEnabled?: boolean;
  eveningReviewEnabled?: boolean;
  eveningReviewTime?: string;
  budgetInDailyMessage?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  prayerTimings?: PrayerTimings;
  prayerLastFetched?: string;
};

function fetchPrayerTimes(
  regionCode: string | null,
  cityCode: string | null,
  methodId: number,
  school: number
) {
  return fetch(
    `/api/prayer?regionCode=${regionCode ?? ""}&cityCode=${cityCode ?? ""}&methodId=${methodId}&school=${school}`
  )
    .then((r) => r.json())
    .then((data) => data)
    .catch((e) => {
      console.error("Failed to fetch prayer times:", e);
      return null;
    });
}

export default function SettingsPage() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [name, setName] = useState("");
  const [telegramUserId, setTelegramUserId] = useState("");
  const [regionCode, setRegionCode] = useState("");
  const [cityCode, setCityCode] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const [prayerTimings, setPrayerTimings] = useState<PrayerTimings | null>(null);
  const [prayerLastFetched, setPrayerLastFetched] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string>("");
  const [importing, setImporting] = useState(false);

  const { config, setTheme, setAccent, resolved } = useTheme();
  const [localTheme, setLocalTheme] = useState<Theme>(config.theme);
  const [localAccent, setLocalAccent] = useState<Accent>(config.accent);

  const THEME_OPTIONS: { value: Theme; label: string; icon: React.ElementType }[] = [
    { value: "system", label: "System", icon: Monitor },
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
  ];

  const ACCENT_OPTIONS: Accent[] = ["indigo", "emerald", "rose", "amber", "violet", "slate"];

  function handleThemeChange(value: string) {
    const theme = value as Theme;
    setLocalTheme(theme);
    setTheme(theme);
  }

  function handleAccentChange(value: string) {
    const accent = value as Accent;
    setLocalAccent(accent);
    setAccent(accent);
  }

  const handleExport = () => {
    window.location.href = "/api/export";
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportStatus("Importing backup data…");
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to import");
      }
      const data = await res.json();
      setImportStatus(
        `Successfully restored: ${data.counts.tasks} tasks, ${data.counts.notes} notes, ${data.counts.transactions} transactions.`
      );
      setTimeout(() => window.location.reload(), 2000);
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  useEffect(() => {
    fetch("/api/preferences")
      .then((r) => r.json())
      .then((body) => {
        const p: Prefs | null = body.preferences ?? null;
        setPrefs(p);
        setName(p?.name ?? "");
        setRegionCode(p?.regionCode ?? "");
        setCityCode(p?.cityCode ?? "");
        // Fetch prayer times after preferences load
        if (p?.regionCode && p?.cityCode) {
          fetchPrayerTimes(
            p.regionCode,
            p.cityCode,
            p.prayerMethodId ?? 3,
            p.asrMadhhab === "HANAFI" ? 1 : 0
          ).then((result) => {
            if (result) {
              setPrayerTimings(result.timings);
              setPrayerLastFetched(result.source);
            }
          });
        }
      })
      .catch(() => setStatus("error"));

    fetch("/api/profile")
      .then((r) => r.json())
      .then((body) => {
        if (body.user?.telegramUserId) {
          setTelegramUserId(body.user.telegramUserId);
        }
      })
      .catch(() => {});
  }, []);

  const region = UZBEKISTAN_REGIONS.find((r) => r.code === regionCode);

  function set<K extends keyof Prefs>(key: K, value: Prefs[K]) {
    setPrefs((p) => ({ ...(p ?? {}), [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    setError("");
    try {
      const [profileRes, prefsRes] = await Promise.all([
        fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim() || null,
            telegramUserId: telegramUserId.trim() || null,
          }),
        }),
        fetch("/api/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim() || null,
            regionCode: regionCode || null,
            cityCode: cityCode || null,
            prayerMethodId: prefs?.prayerMethodId ?? 3,
            asrMadhhab: prefs?.asrMadhhab ?? "SHAFI",
            prayerNotifications: prefs?.prayerNotifications ?? true,
            prayerLeadMinutes: prefs?.prayerLeadMinutes ?? 0,
            dailyAgendaEnabled: prefs?.dailyAgendaEnabled ?? true,
            dailyAgendaTime: prefs?.dailyAgendaTime ?? "07:00",
            taskRemindersEnabled: prefs?.taskRemindersEnabled ?? true,
            eveningReviewEnabled: prefs?.eveningReviewEnabled ?? true,
            eveningReviewTime: prefs?.eveningReviewTime ?? "21:00",
            budgetInDailyMessage: prefs?.budgetInDailyMessage ?? true,
            quietHoursStart: prefs?.quietHoursStart ?? "22:00",
            quietHoursEnd: prefs?.quietHoursEnd ?? "06:00",
          }),
        }),
      ]);
      if (!profileRes.ok || !prefsRes.ok) {
        const body = await prefsRes.json().catch(() => ({}));
        throw new Error(body.error ?? "Save failed");
      }
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 2000);
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Save failed");
    }
  }

  if (!prefs) {
    return <p className="text-sm text-dim">Loading settings…</p>;
  }

  const toggle = (key: keyof Prefs, label: string) => (
    <label className="flex items-center justify-between py-2 text-sm">
      <span className="text-muted">{label}</span>
      <input
        type="checkbox"
        checked={Boolean(prefs[key])}
        onChange={(e) => set(key, e.target.checked as never)}
        className="h-4 w-4 accent-[var(--color-accent)]"
      />
    </label>
  );

  const timeInput = (key: keyof Prefs, label: string) => (
    <label className="flex items-center justify-between gap-4 py-2 text-sm">
      <span className="text-muted">{label}</span>
      <input
        type="time"
        className="input w-28"
        value={String(prefs[key] ?? "07:00")}
        onChange={(e) => set(key, e.target.value as never)}
      />
    </label>
  );

  return (
    <form onSubmit={save} className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Profile, location, prayer and notification preferences.
        </p>
      </div>

      {/* Profile */}
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-muted">Profile</h2>
        <label className="block space-y-1.5 text-sm">
          <span className="text-muted">Display name</span>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            placeholder="Used in greetings"
          />
        </label>
      </section>

      {/* Telegram Bot */}
      <section className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-muted">Telegram Bot</h2>
          <span className={`text-xs px-2 py-0.5 rounded-full ${telegramUserId ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-neutral-800 text-dim"}`}>
            {telegramUserId ? "Connected" : "Not connected"}
          </span>
        </div>
        <label className="block space-y-1.5 text-sm">
          <span className="text-muted">Telegram User ID</span>
          <input
            className="input"
            value={telegramUserId}
            onChange={(e) => setTelegramUserId(e.target.value)}
            placeholder="e.g. 123456789 (from @userinfobot)"
          />
        </label>
        <p className="mt-2 text-xs text-dim">
          Find your Telegram User ID using <strong>@userinfobot</strong> on Telegram.
          Alternatively, link directly inside Telegram by sending <code>/link your-email@domain.com</code> to the bot.
        </p>
      </section>

      {/* Location */}
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-muted">Location</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted">Region</span>
            <select
              className="input"
              value={regionCode}
              onChange={(e) => {
                setRegionCode(e.target.value);
                setCityCode("");
              }}
            >
              <option value="">Select region…</option>
              {UZBEKISTAN_REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted">City / district</span>
            <select
              className="input"
              value={cityCode}
              onChange={(e) => setCityCode(e.target.value)}
              disabled={!region}
            >
              <option value="">{region ? "Select city…" : "Select region first"}</option>
              {region?.cities.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-2 text-xs text-dim">
          Used for prayer times and daily messages. Timezone: Asia/Tashkent ·
          Currency: UZS
        </p>
      </section>

      {/* Language & theme */}
      <section className="card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Palette size={16} className="text-accent" />
          <h2 className="text-sm font-medium text-muted">Appearance</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted">Theme</span>
            <select
              className="input"
              value={localTheme}
              onChange={(e) => handleThemeChange(e.target.value)}
            >
              {THEME_OPTIONS.map((o) => {
                const Icon = o.icon;
                return (
                  <option key={o.value} value={o.value}>
                    <Icon size={14} className="mr-2 inline" /> {o.label}
                  </option>
                );
              })}
            </select>
            <p className="mt-1 text-xs text-dim">
              Currently {resolved} mode. System follows your OS preference.
            </p>
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted">Accent color</span>
            <div className="flex flex-wrap gap-2">
              {ACCENT_OPTIONS.map((accent) => (
                <button
                  key={accent}
                  type="button"
                  onClick={() => handleAccentChange(accent)}
                  aria-pressed={localAccent === accent}
                  className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all ${
                    localAccent === accent
                      ? "ring-2 ring-accent ring-offset-2 scale-105"
                      : "border-transparent hover:border-border-strong"
                  }`}
                >
                  <span className="h-6 w-6 rounded-full" style={{ backgroundColor: "var(--color-accent)" }} />
                  {localAccent === accent && (
                    <span className="absolute -right-1 -bottom-1 flex h-3 w-3 items-center justify-center rounded-full bg-accent text-[10px] font-bold">
                      ✓
                    </span>
                  )}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-dim">
              {ACCENT_DESCRIPTIONS[localAccent]}
            </p>
          </label>
        </div>
        <p className="mt-2 text-xs text-dim">
          Uzbek and Russian translations are architecture-ready and arrive with a
          later release.
        </p>
      </section>

      {/* Prayer */}
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-muted">Prayer times</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted">Calculation method</span>
            <select
              className="input"
              value={prefs.prayerMethodId ?? 3}
              onChange={(e) => set("prayerMethodId", Number(e.target.value))}
            >
              {PRAYER_METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-muted">Asr madhhab</span>
            <select
              className="input"
              value={prefs.asrMadhhab ?? "SHAFI"}
              onChange={(e) => set("asrMadhhab", e.target.value)}
            >
              {ASR_MADHHABS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-2 divide-y divide-border">
          {toggle("prayerNotifications", "Prayer notifications (Telegram)")}
          <label className="flex items-center justify-between gap-4 py-2 text-sm">
            <span className="text-muted">Notify N minutes before prayer</span>
            <input
              type="number"
              min={0}
              max={180}
              className="input w-24"
              value={prefs.prayerLeadMinutes ?? 0}
              onChange={(e) => set("prayerLeadMinutes", Number(e.target.value))}
            />
          </label>
        </div>
        <p className="mt-1 text-xs text-dim">
          Source attribution: times are calculated by the AlAdhan API; you can
          apply manual corrections once the prayer view is available.
        </p>
        {prayerTimings && (
          <div className="mt-3 p-3 bg-dim border border-dim rounded">
            <p className="text-sm font-medium">
              Last fetched: {prayerLastFetched ?? "—"}
            </p>
            <p className="mt-1 text-dim">
              Fajr: {prayerTimings.fajr} &nbsp;|&nbsp; Dhuhr: {prayerTimings.dhuhr} &nbsp;|&nbsp; Asr: {prayerTimings.asr} &nbsp;|&nbsp; Maghrib: {prayerTimings.maghrib} &nbsp;|&nbsp; Isha: {prayerTimings.isha}
            </p>
          </div>
        )}
      </section>

      {/* Notifications */}
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-muted">Notifications</h2>
        <div className="divide-y divide-border">
          {toggle("dailyAgendaEnabled", "Daily agenda message")}
          {timeInput("dailyAgendaTime", "Agenda time")}
          {toggle("taskRemindersEnabled", "Task reminders")}
          {toggle("eveningReviewEnabled", "Evening review prompt")}
          {timeInput("eveningReviewTime", "Evening review time")}
          {toggle("budgetInDailyMessage", "Include budget in daily message")}
          {timeInput("quietHoursStart", "Quiet hours start")}
          {timeInput("quietHoursEnd", "Quiet hours end")}
        </div>
        <p className="mt-2 text-xs text-dim">
          All times are Asia/Tashkent. Telegram delivery starts once the bot is
          connected (Phase 6).
        </p>
      </section>

      {/* Backup & Export */}
      <section className="card p-5">
        <h2 className="mb-3 text-sm font-medium text-muted">Data Backup & Export</h2>
        <p className="mb-4 text-xs text-dim">
          Export your complete Personal OS data as a portable JSON backup, or restore data from a previous backup.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="btn btn-ghost text-xs border border-border"
          >
            Export All Data (JSON)
          </button>
          <label className="btn btn-ghost text-xs border border-border cursor-pointer">
            {importing ? "Importing…" : "Import Backup (JSON)"}
            <input
              type="file"
              accept=".json"
              className="hidden"
              disabled={importing}
              onChange={handleImportFile}
            />
          </label>
        </div>
        {importStatus && <p className="mt-3 text-xs text-dim">{importStatus}</p>}
      </section>

      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={status === "saving"}>
          {status === "saving" ? "Saving…" : "Save settings"}
        </button>
        {status === "saved" && (
          <span className="text-sm text-success">Saved</span>
        )}
        {status === "error" && <span className="text-sm text-danger">{error}</span>}
      </div>
    </form>
  );
}