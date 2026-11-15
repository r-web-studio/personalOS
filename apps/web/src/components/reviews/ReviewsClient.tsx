"use client";

import { useEffect, useState, useCallback } from "react";
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Save,
  CheckCircle2,
  Clock,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Wallet,
  CheckSquare,
  BookOpen,
} from "lucide-react";
import { formatMoney, tashkentParts } from "@personal-os/core";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface MonthlyReview {
  id: string;
  year: number;
  month: number;
  status: "DRAFT" | "COMPLETED";
  autoData: {
    tasks: {
      created: number;
      completed: number;
      pending: number;
      completionRate: number;
    };
    finance: {
      totalIncome: number;
      totalExpense: number;
      netSavings: number;
      topExpenseCategories: Array<{ name: string; amount: number; color?: string | null }>;
    };
    notes: {
      created: number;
    };
    prayers: {
      totalLogged: number;
      onTime: number;
      late: number;
      missed: number;
    };
  } | null;
  achievements: string | null;
  unfinishedGoals: string | null;
  habitsSummary: string | null;
  reflection: string | null;
  nextMonthGoals: string | null;
  updatedAt: string;
}

export function ReviewsClient() {
  const currentParts = tashkentParts();
  const [year, setYear] = useState(currentParts.year);
  const [month, setMonth] = useState(currentParts.month);

  const [review, setReview] = useState<MonthlyReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");

  // Reflection form state
  const [achievements, setAchievements] = useState("");
  const [unfinishedGoals, setUnfinishedGoals] = useState("");
  const [habitsSummary, setHabitsSummary] = useState("");
  const [reflection, setReflection] = useState("");
  const [nextMonthGoals, setNextMonthGoals] = useState("");

  const loadReview = useCallback(async (y: number, m: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reviews?year=${y}&month=${m}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const r: MonthlyReview = data.review;
        setReview(r);
        setAchievements(r.achievements ?? "");
        setUnfinishedGoals(r.unfinishedGoals ?? "");
        setHabitsSummary(r.habitsSummary ?? "");
        setReflection(r.reflection ?? "");
        setNextMonthGoals(r.nextMonthGoals ?? "");
      }
    } catch (err) {
      console.error("Failed to load monthly review:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReview(year, month);
  }, [year, month, loadReview]);

  const handlePrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleCurrentMonth = () => {
    setYear(currentParts.year);
    setMonth(currentParts.month);
  };

  const handleRefreshAutoData = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, month }),
      });
      if (res.ok) {
        const data = await res.json();
        const r: MonthlyReview = data.review;
        setReview((prev) => (prev ? { ...prev, autoData: r.autoData } : r));
      }
    } catch (err) {
      console.error("Failed to refresh auto data:", err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSave = async (statusOverride?: "DRAFT" | "COMPLETED") => {
    if (!review) return;
    setSaving(true);
    setSavedMessage("");
    try {
      const newStatus = statusOverride ?? review.status;
      const res = await fetch(`/api/reviews/${review.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          achievements,
          unfinishedGoals,
          habitsSummary,
          reflection,
          nextMonthGoals,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setReview(data.review);
        setSavedMessage(newStatus === "COMPLETED" ? "Review completed!" : "Saved draft");
        setTimeout(() => setSavedMessage(""), 3000);
      }
    } catch (err) {
      console.error("Failed to save review:", err);
    } finally {
      setSaving(false);
    }
  };

  const auto = review?.autoData;

  return (
    <div className="space-y-6">
      {/* Header with Month Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Monthly Review</h1>
          <p className="mt-1 text-sm text-muted">
            Reflect on real progress, habits, finances, and set focus for next month.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevMonth}
            className="btn btn-ghost px-2"
            title="Previous month"
            disabled={loading}
          >
            <ChevronLeft size={16} />
          </button>
          <button onClick={handleCurrentMonth} className="btn btn-ghost text-sm font-medium">
            {MONTH_NAMES[month - 1]} {year}
          </button>
          <button
            onClick={handleNextMonth}
            className="btn btn-ghost px-2"
            title="Next month"
            disabled={loading}
          >
            <ChevronRight size={16} />
          </button>
          <button
            onClick={handleRefreshAutoData}
            disabled={refreshing || loading}
            className="btn btn-ghost px-2 ml-1"
            title="Recalculate stats from live database"
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-dim">Loading review data…</div>
      ) : (
        <>
          {/* Status banner */}
          <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  review?.status === "COMPLETED"
                    ? "bg-success/15 text-success border border-success/30"
                    : "bg-warning/15 text-warning border border-warning/30"
                }`}
              >
                {review?.status === "COMPLETED" ? (
                  <>
                    <CheckCircle2 size={12} /> Completed
                  </>
                ) : (
                  <>
                    <Clock size={12} /> In Progress (Draft)
                  </>
                )}
              </span>
              <span className="text-xs text-dim">
                {review?.updatedAt
                  ? `Last saved ${new Date(review.updatedAt).toLocaleDateString("en-US", {
                      timeZone: "Asia/Tashkent",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : ""}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {savedMessage && <span className="text-xs text-success">{savedMessage}</span>}
              <button
                onClick={() => handleSave()}
                disabled={saving}
                className="btn btn-ghost text-xs"
              >
                <Save size={13} className="mr-1" />
                {saving ? "Saving…" : "Save Draft"}
              </button>
              {review?.status === "COMPLETED" ? (
                <button
                  onClick={() => handleSave("DRAFT")}
                  disabled={saving}
                  className="btn btn-ghost text-xs text-dim hover:text-ink"
                >
                  Reopen as Draft
                </button>
              ) : (
                <button
                  onClick={() => handleSave("COMPLETED")}
                  disabled={saving}
                  className="btn btn-primary text-xs"
                >
                  <CheckCircle2 size={13} className="mr-1" />
                  Mark Complete
                </button>
              )}
            </div>
          </div>

          {/* Automated System Snapshot from Real DB */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-medium text-muted">
                System Snapshot for {MONTH_NAMES[month - 1]} {year}
              </h2>
              <span className="text-xs text-dim">Computed from real activity</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {/* Task completion */}
              <div className="card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-dim">Task Completion</span>
                  <CheckSquare size={14} className="text-accent" />
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-ink">
                  {auto?.tasks.completionRate ?? 0}%
                </div>
                <p className="mt-1 text-xs text-muted">
                  {auto?.tasks.completed ?? 0} of {auto?.tasks.created ?? 0} tasks finished
                </p>
              </div>

              {/* Finance: Income vs Expense */}
              <div className="card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-dim">Net Savings</span>
                  <Wallet size={14} className="text-accent" />
                </div>
                <div
                  className={`mt-2 text-2xl font-semibold tracking-tight ${
                    (auto?.finance.netSavings ?? 0) >= 0 ? "text-success" : "text-danger"
                  }`}
                >
                  {formatMoney(auto?.finance.netSavings ?? 0)}
                </div>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                  <span className="flex items-center text-success">
                    <TrendingUp size={11} className="mr-0.5" />
                    {formatMoney(auto?.finance.totalIncome ?? 0)}
                  </span>
                  <span>•</span>
                  <span className="flex items-center text-danger">
                    <TrendingDown size={11} className="mr-0.5" />
                    {formatMoney(auto?.finance.totalExpense ?? 0)}
                  </span>
                </div>
              </div>

              {/* Prayer Discipline */}
              <div className="card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-dim">Prayer Logged</span>
                  <Sparkles size={14} className="text-accent" />
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-ink">
                  {auto?.prayers.totalLogged ?? 0}
                </div>
                <p className="mt-1 text-xs text-muted">
                  {auto?.prayers.onTime ?? 0} on time • {auto?.prayers.late ?? 0} late •{" "}
                  {auto?.prayers.missed ?? 0} missed
                </p>
              </div>

              {/* Notes created */}
              <div className="card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-dim">Notes Written</span>
                  <BookOpen size={14} className="text-accent" />
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-ink">
                  {auto?.notes.created ?? 0}
                </div>
                <p className="mt-1 text-xs text-muted">Thoughts & documentation logged</p>
              </div>
            </div>

            {/* Top spending categories breakdown */}
            {auto?.finance.topExpenseCategories && auto.finance.topExpenseCategories.length > 0 && (
              <div className="card mt-3 p-4">
                <span className="text-xs text-dim">Top Spending Categories</span>
                <div className="mt-2 flex flex-wrap gap-3">
                  {auto.finance.topExpenseCategories.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-xs"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: c.color ?? "#9AA0A8" }}
                      />
                      <span className="text-muted">{c.name}:</span>
                      <span className="font-medium text-ink">{formatMoney(c.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Guided Reflection Form */}
          <div className="space-y-4">
            <h2 className="text-sm font-medium text-muted">Monthly Reflection & Intentions</h2>

            <div className="grid gap-4 md:grid-cols-2">
              {/* Achievements */}
              <div className="card p-5">
                <label className="block text-sm font-medium text-ink">
                  🏆 Key Achievements & Wins
                </label>
                <p className="mt-0.5 text-xs text-dim">
                  What goals did you accomplish? What went well this month?
                </p>
                <textarea
                  className="input mt-2.5 min-h-[120px] w-full resize-y text-xs leading-relaxed"
                  placeholder="e.g. Launched project milestone, stayed consistent with morning routine..."
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                />
              </div>

              {/* Unfinished goals & bottlenecks */}
              <div className="card p-5">
                <label className="block text-sm font-medium text-ink">
                  🚧 Unfinished Goals & Obstacles
                </label>
                <p className="mt-0.5 text-xs text-dim">
                  What slipped? What bottlenecks or distractions came up?
                </p>
                <textarea
                  className="input mt-2.5 min-h-[120px] w-full resize-y text-xs leading-relaxed"
                  placeholder="e.g. Missed two workout sessions due to travel; finance tracking slipped mid-month..."
                  value={unfinishedGoals}
                  onChange={(e) => setUnfinishedGoals(e.target.value)}
                />
              </div>

              {/* Habits & Routines */}
              <div className="card p-5">
                <label className="block text-sm font-medium text-ink">
                  🔄 Habits, Routines & Health
                </label>
                <p className="mt-0.5 text-xs text-dim">
                  How was your consistency with prayers, sleep, routines, and energy?
                </p>
                <textarea
                  className="input mt-2.5 min-h-[120px] w-full resize-y text-xs leading-relaxed"
                  placeholder="e.g. Prayer consistency improved significantly; quiet hours helped sleep quality..."
                  value={habitsSummary}
                  onChange={(e) => setHabitsSummary(e.target.value)}
                />
              </div>

              {/* General Reflections */}
              <div className="card p-5">
                <label className="block text-sm font-medium text-ink">
                  💡 Key Learnings & Honest Reflections
                </label>
                <p className="mt-0.5 text-xs text-dim">
                  What did you learn about your work rhythm, priorities, or mindset?
                </p>
                <textarea
                  className="input mt-2.5 min-h-[120px] w-full resize-y text-xs leading-relaxed"
                  placeholder="e.g. Focus blocks before Dhuhr yield the highest output..."
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                />
              </div>
            </div>

            {/* Goals for Next Month */}
            <div className="card p-5">
              <label className="block text-sm font-medium text-ink">
                🎯 Top Goals & Focus for Next Month
              </label>
              <p className="mt-0.5 text-xs text-dim">
                What are the 2-3 most important outcomes to achieve next month?
              </p>
              <textarea
                className="input mt-2.5 min-h-[100px] w-full resize-y text-xs leading-relaxed"
                placeholder="1. Maintain monthly budget under limit&#10;2. Complete Q4 roadmap goals&#10;3. Daily evening review consistency"
                value={nextMonthGoals}
                onChange={(e) => setNextMonthGoals(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleSave()}
                disabled={saving}
                className="btn btn-ghost text-xs"
              >
                <Save size={14} className="mr-1.5" />
                {saving ? "Saving…" : "Save Draft"}
              </button>
              <button
                type="button"
                onClick={() => handleSave("COMPLETED")}
                disabled={saving}
                className="btn btn-primary text-xs"
              >
                <CheckCircle2 size={14} className="mr-1.5" />
                Complete & Finalize Review
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
