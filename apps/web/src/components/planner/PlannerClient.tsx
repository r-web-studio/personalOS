"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Trash2 } from "lucide-react";
import { addDaysKey, tashkentDayKey, weekdayMon0 } from "@personal-os/core";
import {
  dueLabel,
  formatDayLabel,
  formatHeaderLabel,
  isOverdue,
  recurrenceLabel,
  shiftAnchor,
  taskColor,
  viewRange,
  WEEKDAY_LABELS,
  type CategoryDto,
  type PlannerView,
  type TaskDto,
} from "./shared";
import { TaskEditor } from "./TaskEditor";
import { MonthGrid } from "./MonthGrid";

const PRIORITY_DOT: Record<TaskDto["priority"], string> = {
  URGENT: "bg-danger",
  HIGH: "bg-warning",
  MEDIUM: "bg-accent",
  LOW: "bg-dim",
};

const STATUS_FILTER = "PENDING,IN_PROGRESS,COMPLETED";

type EditorState = {
  task: TaskDto | null;
  defaultDueKey?: string;
};

function hexToRgba(hex: string, a: number) {
  const h = (hex || "").replace("#", "");
  if (h.length !== 6) return `rgba(124,140,248,${a})`;
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

export function PlannerClient() {
  const [view, setView] = useState<PlannerView>("day");
  const [anchor, setAnchor] = useState(() => tashkentDayKey());

  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [overdue, setOverdue] = useState<TaskDto[]>([]);
  const [undated, setUndated] = useState<TaskDto[]>([]);
  const [routines, setRoutines] = useState<TaskDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);

  const load = useCallback(async (view: PlannerView, anchor: string) => {
    setLoading(true);
    setError(null);
    try {
      const { from, to } = viewRange(view, anchor);
      const rangeQs = new URLSearchParams({
        from,
        to,
        status: STATUS_FILTER,
        take: "200",
      });
      const overdueQs = new URLSearchParams({
        to: addDaysKey(from, -1),
        status: "PENDING,IN_PROGRESS",
        take: "50",
      });
      const undatedQs = new URLSearchParams({
        undated: "1",
        status: "PENDING,IN_PROGRESS",
        take: "100",
      });
      const routineQs = new URLSearchParams({ routine: "1", take: "100" });

      const [r1, r2, r3, r4, r5] = await Promise.all([
        fetch(`/api/tasks?${rangeQs}`),
        fetch(`/api/tasks?${overdueQs}`),
        fetch(`/api/tasks?${undatedQs}`),
        fetch(`/api/tasks?${routineQs}`),
        fetch(`/api/task-categories`),
      ]);
      if (!r1.ok || !r2.ok || !r3.ok || !r4.ok || !r5.ok) throw new Error("load failed");
      const [b1, b2, b3, b4, b5] = await Promise.all([
        r1.json(),
        r2.json(),
        r3.json(),
        r4.json(),
        r5.json(),
      ]);
      setTasks(b1.tasks ?? []);
      setOverdue(b2.tasks ?? []);
      setUndated(b3.tasks ?? []);
      setRoutines(b4.tasks ?? []);
      setCategories(b5.categories ?? []);
    } catch {
      setError("Failed to load tasks. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(view, anchor);
  }, [view, anchor, load]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast((t) => (t === message ? null : t)), 4500);
  }

  async function toggle(task: TaskDto) {
    setBusyId(task.id);
    try {
      const next = task.status === "COMPLETED" ? "PENDING" : "COMPLETED";
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Failed to update task");
        return;
      }
      if (body.spawned) {
        const key = body.spawned.dueDate
          ? tashkentDayKey(new Date(body.spawned.dueDate))
          : null;
        showToast(
          key ? `Next occurrence scheduled for ${formatDayLabel(key)}.` : "Next occurrence created.",
        );
      }
      await load(view, anchor);
    } catch {
      setError("Network error");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(task: TaskDto) {
    if (!window.confirm(`Delete "${task.title}"? Subtasks are deleted too.`)) return;
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Failed to delete task");
        return;
      }
      await load(view, anchor);
    } catch {
      setError("Network error");
    } finally {
      setBusyId(null);
    }
  }

  const headerLabel = formatHeaderLabel(view, anchor);
  const today = tashkentDayKey();

  const dayTasks = tasks.filter(
    (t) => t.dueDate && tashkentDayKey(new Date(t.dueDate)) === anchor,
  );
  const routineForDay = routines.filter(
    (t) => !t.dueDate || tashkentDayKey(new Date(t.dueDate)) !== anchor,
  );

  return (
    <div className="space-y-4">
      <div className="gcal-shell">
        <div className="gcal-top">
          <div className="flex items-center gap-2">
            <button
              className="gcal-chip"
              onClick={() => setAnchor(tashkentDayKey())}
            >
              Today
            </button>
            <button className="gcal-icon" aria-label="Previous" onClick={() => setAnchor((a) => shiftAnchor(view, a, -1))}>
              <ChevronLeft size={18} />
            </button>
            <button className="gcal-icon" aria-label="Next" onClick={() => setAnchor((a) => shiftAnchor(view, a, 1))}>
              <ChevronRight size={18} />
            </button>
            <h1 className="ml-1 text-[1.35rem] font-medium tracking-tight text-ink">{headerLabel}</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="gcal-seg" role="tablist" aria-label="Calendar view">
              {(["day", "week", "month"] as const).map((v) => (
                <button key={v} data-active={view === v} onClick={() => setView(v)}>
                  {v[0].toUpperCase() + v.slice(1)}
                </button>
              ))}
            </div>
            <button
              className="inline-flex items-center gap-2 rounded-full bg-[#1a73e8] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:brightness-110"
              onClick={() => setEditor({ task: null, defaultDueKey: view === "day" ? anchor : today })}
            >
              <Plus size={16} />
              Create
            </button>
          </div>
        </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          <span>{error}</span>
          <button onClick={() => void load(view, anchor)} aria-label="Retry" className="hover:opacity-70">
            <RefreshCw size={14} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 p-10 text-sm text-dim">
          <RefreshCw size={14} className="animate-spin" />
          Loading tasks…
        </div>
      ) : view === "day" ? (
        <div className="space-y-4 p-4">
          {overdue.length > 0 && (
            <Section title="Overdue" accent="text-danger">
              {overdue.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  busy={busyId === task.id}
                  onToggle={() => void toggle(task)}
                  onEdit={() => setEditor({ task })}
                  onDelete={() => void remove(task)}
                />
              ))}
            </Section>
          )}

          <Section
            title="Scheduled"
            action={
              <button
                className="text-xs text-accent hover:underline"
                onClick={() => setEditor({ task: null, defaultDueKey: anchor })}
              >
                Add task
              </button>
            }
          >
            {dayTasks.length === 0 ? (
              <Empty text="Nothing scheduled for this day." />
            ) : (
              dayTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  busy={busyId === task.id}
                  onToggle={() => void toggle(task)}
                  onEdit={() => setEditor({ task })}
                  onDelete={() => void remove(task)}
                />
              ))
            )}
          </Section>

          <Section title="Unscheduled">
            {undated.length === 0 ? (
              <Empty text="No undated tasks." />
            ) : (
              undated.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  busy={busyId === task.id}
                  onToggle={() => void toggle(task)}
                  onEdit={() => setEditor({ task })}
                  onDelete={() => void remove(task)}
                />
              ))
            )}
          </Section>

          <Section title="Routines">
            {routineForDay.length === 0 ? (
              <Empty text="No routines yet. Mark a task as a routine in the editor." />
            ) : (
              routineForDay.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  busy={busyId === task.id}
                  onToggle={() => void toggle(task)}
                  onEdit={() => setEditor({ task })}
                  onDelete={() => void remove(task)}
                />
              ))
            )}
          </Section>
        </div>
      ) : view === "week" ? (
        <div className="grid gap-px overflow-hidden border-t border-border bg-border sm:grid-cols-2 lg:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDaysKey(viewRange("week", anchor).from, i)).map(
            (key) => {
              const dayTasks = tasks.filter(
                (t) => t.dueDate && tashkentDayKey(new Date(t.dueDate)) === key,
              );
              const isToday = key === today;
              return (
                <div key={key} className="flex min-h-[180px] flex-col bg-surface">
                  <button
                    onClick={() => { setAnchor(key); setView("day"); }}
                    className="flex flex-col items-center gap-0.5 px-2 py-2 text-center hover:bg-surface-2/50"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-dim">
                      {WEEKDAY_LABELS[weekdayMon0(key)]}
                    </span>
                    <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${isToday ? "bg-[#1a73e8] text-white" : "text-ink"}`}>
                      {Number(key.slice(8, 10))}
                    </span>
                  </button>
                  <ul className="flex-1 space-y-1 px-1.5 pb-2">
                    {dayTasks.length === 0 ? (
                      <li className="text-center text-[11px] text-dim">—</li>
                    ) : (
                      dayTasks.map((task) => {
                        const c = taskColor(task);
                        const done = task.status === "COMPLETED";
                        return (
                          <li key={task.id}>
                            <button
                              onClick={() => setEditor({ task })}
                              className="gcal-event"
                              style={{
                                background: done ? hexToRgba(c, 0.12) : hexToRgba(c, 0.22),
                                color: done ? "var(--color-dim)" : "var(--color-ink)",
                                borderLeft: `3px solid ${c}`,
                                textDecoration: done ? "line-through" : "none",
                              }}
                              title={task.title}
                            >
                              <span className="truncate">{task.title}</span>
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>
                  <button
                    onClick={() => setEditor({ task: null, defaultDueKey: key })}
                    className="mx-1.5 mb-2 flex items-center justify-center gap-1 rounded-full border border-dashed border-border py-1 text-[11px] font-medium text-dim hover:border-[#1a73e8] hover:text-[#1a73e8]"
                  >
                    <Plus size={11} /> Add
                  </button>
                </div>
              );
            },
          )}
        </div>
      ) : (
        <div>
          <MonthGrid
            anchor={anchor}
            tasks={tasks}
            selected={anchor}
            onSelectDay={(key) => { setAnchor(key); setView("day"); }}
            onEditTask={(task) => setEditor({ task })}
          />
        </div>
      )}
      </div>

      {editor && (
        <TaskEditor
          task={editor.task}
          defaultDueKey={editor.defaultDueKey}
          categories={categories}
          onClose={() => setEditor(null)}
          onSaved={() => void load(view, anchor)}
        />
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-border bg-surface px-4 py-2 text-sm text-ink shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  accent,
  action,
  children,
}: {
  title: string;
  accent?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-4">
      <div className="mb-1 flex items-center justify-between">
        <h2 className={`text-sm font-medium ${accent ?? "text-muted"}`}>{title}</h2>
        {action}
      </div>
      <ul className="divide-y divide-border">{children}</ul>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <li className="py-3 text-sm text-dim">{text}</li>;
}

function TaskRow({
  task,
  busy,
  onToggle,
  onEdit,
  onDelete,
}: {
  task: TaskDto;
  busy: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const done = task.status === "COMPLETED";
  const due = dueLabel(task);
  const overdueRow = isOverdue(task);
  const rec = recurrenceLabel(task.recurrenceUnit, task.recurrenceInterval, task.recurrenceDays);
  const subs = task.subtasks ?? [];
  const subsDone = subs.filter((s) => s.status === "COMPLETED").length;
  const c = taskColor(task);

  return (
    <li className="group flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-surface-2/40" style={{ borderLeft: `3px solid ${hexToRgba(c, 0.7)}` }}>
      <button
        onClick={onToggle}
        disabled={busy}
        aria-label={done ? "Mark as pending" : "Mark as completed"}
        className={`flex shrink-0 items-center justify-center rounded-full border transition-colors ${
          done ? "border-success bg-success/20" : "border-border-strong hover:border-accent"
        }`}
        style={{ width: 18, height: 18 }}
      >
        {done && (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M1.5 5.5L4 8L8.5 2.5" stroke="var(--color-success)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c }} title="Event color" />
      <button
        onClick={onEdit}
        className={`min-w-0 flex-1 truncate text-left text-sm ${done ? "text-dim line-through" : "text-ink"}`}
        title={task.title}
      >
        {task.title}
        {task.isRoutine && (
          <span className="ml-2 rounded-full border border-border px-1.5 py-0.5 text-[10px] text-dim">routine</span>
        )}
      </button>
      {subs.length > 0 && (
        <span className="shrink-0 text-[11px] text-dim" title="Subtasks completed">{subsDone}/{subs.length}</span>
      )}
      {rec && (
        <span className="hidden shrink-0 items-center gap-1 text-[11px] text-dim md:flex" title={rec}><RefreshCw size={11} /></span>
      )}
      {task.category?.name && (
        <span className="hidden shrink-0 text-xs text-dim lg:inline">{task.category.name}</span>
      )}
      {due && (
        <span className={`shrink-0 text-xs ${overdueRow ? "text-danger" : "text-dim"}`}>{due}</span>
      )}
      <button
        onClick={onDelete}
        aria-label="Delete task"
        className="shrink-0 text-dim opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
      >
        <Trash2 size={14} />
      </button>
    </li>
  );
}
