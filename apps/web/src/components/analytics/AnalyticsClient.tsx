"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RotateCw } from "lucide-react";
import { formatMoney } from "@personal-os/core";
import { MONTHS_SHORT, dayLabel } from "@/components/finance/shared";

type MonthlyRow = { key: string; income: number; expense: number };
type CategoryTotal = { name: string; color: string; total: number; categoryId: string };
type BudgetStat = {
  id: string;
  period: string;
  amount: number;
  spent: number;
  currency: string;
  name: string;
  color: string;
};
type WeeklyRow = { key: string; completed: number };

type Payload = {
  monthly: MonthlyRow[];
  categoryTotals: CategoryTotal[];
  budgets: BudgetStat[];
  taskWeekly: WeeklyRow[];
  taskStatus: Record<string, number>;
  totals: { income: number; expense: number; balance: number };
  priorityCounts: Record<string, number>;
  totalTasks: number;
  completedTasksAllTime: number;
  pendingTasks: number;
};

type PriorityRow = {
  priority: string;
  count: number;
};

const AXIS = { stroke: "#2c3447", fontSize: 11, fill: "#8a93a6" };
const TICKS = { line: false, tick: { fill: "#8a93a6", fontSize: 11 } };
const C_INCOME = "#4dd4c0";
const C_EXPENSE = "#ff6b6b";
const C_ACCENT = "#7c8cf8";
const PRIORITY_DOT: Record<string, string> = {
  LOW: "bg-dim",
  MEDIUM: "bg-accent",
  HIGH: "bg-warning",
  URGENT: "bg-danger",
};

const TOOLTIP_STYLE = {
  contentStyle: {
    background: "#1d2333",
    border: "1px solid #2c3447",
    borderRadius: 8,
    fontSize: 12,
    color: "#e6e9ef",
  },
  labelStyle: { color: "#8a93a6" },
};

function shortMoney(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

function monthShort(key: string): string {
  const m = Number(key.slice(5, 7));
  return MONTHS_SHORT[m - 1];
}

function ChartCard({ title, subtitle, empty, children }: {
  title: string;
  subtitle?: string;
  empty?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="card p-4">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      {subtitle && <p className="mb-3 text-[11px] text-dim">{subtitle}</p>}
      {empty ? (
        <div className="flex h-[240px] items-center justify-center px-4 text-center text-sm text-dim">
          {empty}
        </div>
      ) : (
        <div className="mt-2 h-[240px]">{children}</div>
      )}
    </section>
  );
}

export function AnalyticsClient() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/analytics")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("load failed"))))
      .then((body) => {
        if (!cancelled) setData(body);
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load analytics. Check your connection and try again.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
        {error}
      </div>
    );
  }
  if (!data) {
    return (
      <div className="card flex items-center justify-center gap-2 p-10 text-sm text-dim">
        <RotateCw className="h-4 w-4 animate-spin" /> Loading analytics…
      </div>
    );
  }

  const financeData = data.monthly.map((m) => ({
    label: monthShort(m.key),
    income: m.income,
    expense: m.expense,
  }));
  const hasFinance = data.monthly.some((m) => m.income !== 0 || m.expense !== 0);
  const hasCategories = data.categoryTotals.length > 0;
  const hasBudgets = data.budgets.length > 0;
  const hasTasks = data.taskWeekly.some((w) => w.completed !== 0);
  const totalCompleted = data.taskStatus.COMPLETED ?? 0;
  const totalTasks = data.totalTasks ?? 0;
  const completedAllTime = data.completedTasksAllTime ?? 0;
  const pendingTasks = data.pendingTasks ?? 0;
  const priorityCounts = data.priorityCounts ?? { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 };

  const budgetData = data.budgets.map((b) => ({
    name: `${b.name} (${b.period.slice(0, 3).toLowerCase()})`,
    limit: b.amount,
    spent: b.spent,
    over: b.spent > b.amount,
  }));

  const weeklyData = data.taskWeekly.map((w) => ({
    label: dayLabel(`${w.key}T12:00:00.000Z`),
    completed: w.completed,
  }));

  const statusRows = (["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const).map((s) => ({
    status: s,
    count: data.taskStatus[s] ?? 0,
  }));
  const statusTotal = statusRows.reduce((sum, r) => sum + r.count, 0);

  const priorityRows = (["LOW", "MEDIUM", "HIGH", "URGENT"] as const).map((p) => ({
    priority: p,
    count: priorityCounts[p] ?? 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs text-muted">Income this month</p>
          <p className="mt-1 text-xl font-semibold text-success">{formatMoney(data.totals.income)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Expenses this month</p>
          <p className="mt-1 text-xl font-semibold text-danger">{formatMoney(data.totals.expense)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Balance this month</p>
          <p className={`mt-1 text-xl font-semibold ${data.totals.balance < 0 ? "text-danger" : "text-ink"}`}>
            {formatMoney(data.totals.balance)}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Tasks (all time)</p>
          <p className="mt-1 text-xl font-semibold text-ink">{totalTasks}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs text-muted">Completed (all time)</p>
          <p className="mt-1 text-xl font-semibold text-ink">{completedAllTime}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Pending</p>
          <p className="mt-1 text-xl font-semibold text-warning">{pendingTasks}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Priority distribution</p>
          <p className="mt-1 text-sm font-medium">
            {priorityRows.map((pr) => (
              <span key={pr.priority} className="mr-2 text-xs">
                {pr.priority}: {pr.count}
              </span>
            ))}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Income vs expenses"
          subtitle="Last 6 months"
          empty={hasFinance ? undefined : "No transactions yet — add some on the Finance page."}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={financeData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#232a3c" vertical={false} />
              <XAxis dataKey="label" axisLine={AXIS} tickLine={TICKS.line} tick={TICKS.tick} />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#8a93a6", fontSize: 11 }}
                tickFormatter={shortMoney}
                width={44}
              />
              <Tooltip
                {...TOOLTIP_STYLE}
                formatter={(value) => formatMoney(Number(value))}
              />
              <Bar dataKey="income" name="Income" fill={C_INCOME} radius={[3, 3, 0, 0]} />
              <Bar dataKey="expense" name="Expenses" fill={C_EXPENSE} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Spending by category"
          subtitle="This month"
          empty={hasCategories ? undefined : "No expenses recorded this month yet."}
        >
          {hasCategories ? (
            <div className="flex h-full items-center gap-3">
              <ResponsiveContainer width="60%" height="100%">
                <PieChart>
                  <Pie
                    data={data.categoryTotals}
                    dataKey="total"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={2}
                    stroke="#141824"
                  >
                    {data.categoryTotals.map((c) => (
                      <Cell key={c.categoryId || c.name} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP_STYLE} formatter={(value) => formatMoney(Number(value))} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="min-w-0 flex-1 space-y-1.5">
                {data.categoryTotals.slice(0, 8).map((c) => (
                  <li key={c.categoryId || c.name} className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                    <span className="min-w-0 flex-1 truncate text-muted">{c.name}</span>
                    <span className="shrink-0 font-medium text-ink">{formatMoney(c.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </ChartCard>

        <ChartCard
          title="Budgets vs actual"
          subtitle="Current period"
          empty={hasBudgets ? undefined : "No budgets yet — set limits on the Finance page."}
        >
          {hasBudgets && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#232a3c" vertical={false} />
                <XAxis dataKey="name" axisLine={AXIS} tickLine={TICKS.line} tick={{ fill: "#8a93a6", fontSize: 10 }} interval={0} angle={-12} height={44} textAnchor="end" />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#8a93a6", fontSize: 11 }}
                  tickFormatter={shortMoney}
                  width={44}
                />
                <Tooltip {...TOOLTIP_STYLE} formatter={(value) => formatMoney(Number(value))} />
                <Bar dataKey="limit" name="Limit" fill="#465080" radius={[3, 3, 0, 0]} />
                <Bar dataKey="spent" name="Spent" radius={[3, 3, 0, 0]}>
                  {budgetData.map((b) => (
                    <Cell key={b.name} fill={b.over ? C_EXPENSE : C_INCOME} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Task completion"
          subtitle="Last 8 weeks"
          empty={hasTasks ? undefined : "No tasks completed in the last 8 weeks."}
        >
          {hasTasks && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#232a3c" vertical={false} />
                <XAxis dataKey="label" axisLine={AXIS} tickLine={TICKS.line} tick={{ fill: "#8a93a6", fontSize: 10 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#8a93a6", fontSize: 11 }} width={28} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(value) => `${value} completed`} />
                <Bar dataKey="completed" name="Completed" fill={C_ACCENT} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Task status</h2>
        {statusTotal === 0 ? (
          <p className="py-4 text-center text-sm text-dim">No tasks yet — create some in the Planner.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {statusRows.map((r) => {
              const pct = statusTotal > 0 ? Math.round((r.count / statusTotal) * 100) : 0;
              const color =
                r.status === "COMPLETED" ? "bg-success" : r.status === "IN_PROGRESS" ? "bg-accent" : "bg-warning";
              return (
                <div key={r.status}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-muted">
                      {r.status === "PENDING" ? "To do" : r.status === "IN_PROGRESS" ? "In progress" : "Completed"}
                    </span>
                    <span className="text-ink">
                      {r.count} <span className="text-dim">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Priority distribution</h2>
        {priorityRows.length > 0 ? (
          <div className="mt-3 space-y-2">
            {priorityRows.map((pr) => {
              const color = PRIORITY_DOT[pr.priority as keyof typeof PRIORITY_DOT];
              return (
                <div key={pr.priority} className="flex items-center justify-between text-xs">
                  <span className="text-muted">{pr.priority}</span>
                  <span className="text-ink">{pr.count} tasks</span>
                  <div
                    className={`h-1.5 overflow-hidden rounded-full ${color}`}
                    style={{ width: `${statusTotal > 0 ? Math.round((pr.count / statusTotal) * 100) : 0}%` }}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-4 text-center text-sm text-dim">No tasks yet.</p>
        )}
      </section>
    </div>
  );
}