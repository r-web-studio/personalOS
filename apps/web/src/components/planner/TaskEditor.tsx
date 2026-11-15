"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, X, Check } from "lucide-react";
import {
  CALENDAR_COLOR_PALETTES,
  WEEKDAY_LABELS,
  type CategoryDto,
  type RecurrenceUnit,
  type SubtaskDto,
  type TaskDto,
  type TaskPriority,
  type TaskStatus,
} from "./shared";

type Props = {
  task: TaskDto | null;
  defaultDueKey?: string;
  defaultStatus?: TaskStatus;
  categories: CategoryDto[];
  onClose: () => void;
  onSaved: () => void;
};

const PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const UNITS: RecurrenceUnit[] = ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"];

function splitDue(dueDate: string | null, hasDueTime: boolean): { date: string; time: string } {
  if (!dueDate) return { date: "", time: "" };
  const d = new Date(dueDate);
  // Wall time in Tashkent (UTC+5)
  const t = new Date(d.getTime() + 5 * 3600_000);
  const date = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
  const time = hasDueTime
    ? `${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}`
    : "";
  return { date, time };
}

export function TaskEditor({
  task,
  defaultDueKey,
  categories: categoriesProp,
  onClose,
  onSaved,
}: Props) {
  const editing = Boolean(task);
  const [categories, setCategories] = useState<CategoryDto[]>(categoriesProp);
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "MEDIUM");
  const [categoryId, setCategoryId] = useState<string>(task?.categoryId ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "PENDING");
  const [due, setDue] = useState(() =>
    task
      ? splitDue(task.dueDate, task.hasDueTime)
      : { date: defaultDueKey ?? "", time: "" },
  );
  const [hasTime, setHasTime] = useState(task?.hasDueTime ?? false);
  const [unit, setUnit] = useState<RecurrenceUnit>(task?.recurrenceUnit ?? "NONE");
  const [interval, setInterval] = useState(task?.recurrenceInterval ?? 1);
  const [days, setDays] = useState<number[]>(task?.recurrenceDays ?? []);
  const [color, setColor] = useState<string>(task?.color ?? "");
  const [colorPalette, setColorPalette] = useState<(typeof CALENDAR_COLOR_PALETTES)[number]["id"]>("google");
  const [endAt, setEndAt] = useState(() => splitDue(task?.recurrenceEndAt ?? null, false).date);
  const [isRoutine, setIsRoutine] = useState(task?.isRoutine ?? false);

  const [subtasks, setSubtasks] = useState<SubtaskDto[]>(task?.subtasks ?? []);
  const [newSubtask, setNewSubtask] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    let cancelled = false;
    fetch(`/api/tasks?parentId=${task.id}&status=PENDING,IN_PROGRESS,COMPLETED&take=100`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((body) => {
        if (!cancelled) setSubtasks(body.tasks ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [task]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function dueIso(): string | null {
    if (!due.date) return null;
    if (hasTime && due.time) {
      const [y, m, d] = due.date.split("-").map(Number);
      const [hh, mm] = due.time.split(":").map(Number);
      return new Date(Date.UTC(y, m - 1, d, hh, mm, 0) - 5 * 3600_000).toISOString();
    }
    const [y, m, d] = due.date.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d) - 5 * 3600_000).toISOString();
  }

  function endAtIso(): string | null {
    if (!endAt) return null;
    const [y, m, d] = endAt.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d) - 5 * 3600_000).toISOString();
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        priority,
        categoryId: categoryId || null,
        color: color || null,
        dueDate: dueIso(),
        hasDueTime: hasTime && Boolean(due.time),
        recurrenceUnit: unit,
        recurrenceInterval: interval,
        recurrenceDays: unit === "WEEKLY" ? days : [],
        recurrenceEndAt: endAtIso(),
        isRoutine,
        ...(editing && { status }),
      };
      const res = await fetch(editing ? `/api/tasks/${task!.id}` : "/api/tasks", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Failed to save task");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  async function removeTask() {
    if (!task) return;
    if (!window.confirm(`Delete "${task.title}"? Subtasks are deleted too.`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Failed to delete task");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  async function addSubtask() {
    const t = newSubtask.trim();
    if (!task || !t) return;
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: t, parentId: task.id, priority }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Failed to add subtask");
        return;
      }
      setNewSubtask("");
      setSubtasks((prev) => [
        ...prev,
        {
          id: body.task.id,
          title: body.task.title,
          status: body.task.status,
          priority: body.task.priority,
          dueDate: body.task.dueDate,
          order: body.task.order ?? 0,
        },
      ]);
    } catch {
      setError("Network error");
    }
  }

  async function toggleSubtask(st: SubtaskDto) {
    const next = st.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    setSubtasks((prev) => prev.map((s) => (s.id === st.id ? { ...s, status: next } : s)));
    const res = await fetch(`/api/tasks/${st.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!res.ok) {
      setSubtasks((prev) => prev.map((s) => (s.id === st.id ? { ...s, status: st.status } : s)));
      setError("Failed to update subtask");
    }
  }

  async function deleteSubtask(st: SubtaskDto) {
    const res = await fetch(`/api/tasks/${st.id}`, { method: "DELETE" });
    if (res.ok) setSubtasks((prev) => prev.filter((s) => s.id !== st.id));
    else setError("Failed to delete subtask");
  }

  async function createCategory() {
    const name = window.prompt("New category name:");
    if (!name?.trim()) return;
    const res = await fetch("/api/task-categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      setCategories((prev) => [...prev, body.category]);
      setCategoryId(body.category.id);
    } else {
      setError(body.error ?? "Failed to create category");
    }
  }

  const doneCount = subtasks.filter((s) => s.status === "COMPLETED").length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-8">
      <div className="card w-full max-w-lg p-5" role="dialog" aria-modal="true" aria-label={editing ? "Edit task" : "New task"}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">{editing ? "Edit task" : "New task"}</h2>
          <button onClick={onClose} aria-label="Close" className="text-dim hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={save} className="space-y-3">
          <input
            className="input"
            placeholder="Task title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={500}
            autoFocus
          />
          <textarea
            className="input min-h-[72px] resize-y"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={5000}
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              className="input"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              aria-label="Priority"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                className="input flex-1"
                value={categoryId}
                onChange={(e) => {
                  if (e.target.value === "__new__") void createCategory();
                  else setCategoryId(e.target.value);
                }}
                aria-label="Category"
              >
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value="__new__">+ New category…</option>
              </select>
            </div>
          </div>

          {editing && (
            <select
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              aria-label="Status"
            >
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          )}

          <div className="flex gap-2">
            <input
              type="date"
              className="input flex-1"
              value={due.date}
              onChange={(e) => setDue((d) => ({ ...d, date: e.target.value }))}
              aria-label="Due date"
            />
            <label className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs text-muted">
              <input
                type="checkbox"
                checked={hasTime}
                onChange={(e) => setHasTime(e.target.checked)}
              />
              time
            </label>
            {hasTime && (
              <input
                type="time"
                className="input w-28"
                value={due.time}
                onChange={(e) => setDue((d) => ({ ...d, time: e.target.value }))}
                aria-label="Due time"
              />
            )}
          </div>

          <div className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted">Event color</span>
              <select
                className="input h-8 w-auto py-0 text-xs"
                value={colorPalette}
                onChange={(e) => setColorPalette(e.target.value as (typeof CALENDAR_COLOR_PALETTES)[number]["id"])}
                aria-label="Color palette"
              >
                {CALENDAR_COLOR_PALETTES.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} palette</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="gcal-palette-swatch"
                data-active={color === ""}
                style={{ background: "linear-gradient(135deg,#7c8cf8,#33b679)" }}
                onClick={() => setColor("")}
                title="Auto (category/default)"
                aria-label="Auto color"
              />
              {(CALENDAR_COLOR_PALETTES.find((p) => p.id === colorPalette) ?? CALENDAR_COLOR_PALETTES[0]).colors.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="gcal-palette-swatch"
                  data-active={color.toUpperCase() === c.toUpperCase()}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                  title={c}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>

          {/* Recurrence */}
          <div className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex items-center gap-2">
              <span className="w-20 shrink-0 text-xs text-muted">Repeat</span>
              <select
                className="input flex-1"
                value={unit}
                onChange={(e) => setUnit(e.target.value as RecurrenceUnit)}
                aria-label="Recurrence unit"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u === "NONE" ? "Never" : u.charAt(0) + u.slice(1).toLowerCase()}
                  </option>
                ))}
              </select>
              {unit !== "NONE" && (
                <input
                  type="number"
                  min={1}
                  max={365}
                  className="input w-16"
                  value={interval}
                  onChange={(e) => setInterval(Math.max(1, Number(e.target.value) || 1))}
                  aria-label="Recurrence interval"
                />
              )}
            </div>
            {unit === "WEEKLY" && (
              <div className="flex flex-wrap gap-1 pl-[4.75rem]">
                {WEEKDAY_LABELS.map((label, i) => {
                  const active = days.includes(i);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() =>
                        setDays((prev) =>
                          prev.includes(i) ? prev.filter((d) => d !== i) : [...prev, i],
                        )
                      }
                      className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                        active
                          ? "border-accent bg-accent/15 text-accent"
                          : "border-border text-dim hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
            {unit !== "NONE" && (
              <div className="flex items-center gap-2">
                <span className="w-20 shrink-0 text-xs text-muted">Ends</span>
                <input
                  type="date"
                  className="input flex-1"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                  aria-label="Recurrence end date"
                />
              </div>
            )}
            <label className="flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={isRoutine}
                onChange={(e) => setIsRoutine(e.target.checked)}
              />
              Mark as routine (habit)
            </label>
          </div>

          {editing && (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">
                  Subtasks{subtasks.length > 0 && ` · ${doneCount}/${subtasks.length}`}
                </span>
              </div>
              <ul className="space-y-1">
                {subtasks.map((st) => (
                  <li key={st.id} className="group flex items-center gap-2 text-sm">
                    <button
                      type="button"
                      onClick={() => toggleSubtask(st)}
                      aria-label="Toggle subtask"
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        st.status === "COMPLETED"
                          ? "border-success bg-success/20"
                          : "border-border-strong hover:border-accent"
                      }`}
                    >
                      {st.status === "COMPLETED" && <Check size={10} className="text-success" />}
                    </button>
                    <span
                      className={`flex-1 truncate ${st.status === "COMPLETED" ? "text-dim line-through" : ""}`}
                    >
                      {st.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteSubtask(st)}
                      aria-label="Delete subtask"
                      className="text-dim opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  className="input flex-1"
                  placeholder="Add subtask"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSubtask();
                    }
                  }}
                  maxLength={500}
                />
                <button type="button" onClick={addSubtask} className="btn btn-ghost px-3">
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )}

          {error && <p className="text-xs text-danger">{error}</p>}

          <div className="flex items-center justify-between pt-1">
            {editing ? (
              <button
                type="button"
                onClick={removeTask}
                className="btn btn-ghost text-danger"
                disabled={saving}
              >
                <Trash2 size={14} />
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn btn-ghost" disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create task"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
