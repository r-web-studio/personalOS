"use client";

import { addDaysKey, tashkentDayKey, weekdayMon0 } from "@personal-os/core";
import { pad2, taskColor, type TaskDto } from "./shared";

type Props = {
  anchor: string;
  tasks: TaskDto[];
  selected: string;
  onSelectDay: (dayKey: string) => void;
  onEditTask: (task: TaskDto) => void;
};

function hexToRgba(hex: string, a: number) {
  const h = hex.replace("#", "");
  if (h.length !== 6) return `rgba(124,140,248,${a})`;
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

export function MonthGrid({ anchor, tasks, selected, onSelectDay, onEditTask }: Props) {
  const [y, m] = anchor.split("-").map(Number);
  const first = `${y}-${pad2(m)}-01`;
  const gridStart = addDaysKey(first, -weekdayMon0(first));
  const cells = Array.from({ length: 42 }, (_, i) => addDaysKey(gridStart, i));
  const today = tashkentDayKey();

  const byDay = new Map<string, TaskDto[]>();
  for (const task of tasks) {
    if (!task.dueDate) continue;
    const key = tashkentDayKey(new Date(task.dueDate));
    const list = byDay.get(key);
    if (list) list.push(task);
    else byDay.set(key, [task]);
  }

  return (
    <div className="gcal-shell">
      <div className="grid grid-cols-7 border-b border-border bg-[color-mix(in_srgb,var(--color-surface-2)_70%,transparent)]">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wide text-dim">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((key) => {
          const inMonth = key.startsWith(`${y}-${pad2(m)}`);
          const dayTasks = (byDay.get(key) ?? [])
            .slice()
            .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1));
          const hidden = dayTasks.length - 3;
          const isToday = key === today;
          return (
            <div
              key={key}
              onClick={() => onSelectDay(key)}
              className={`min-h-[112px] cursor-pointer border-b border-r border-border p-1 transition-colors last:border-r-0 hover:bg-[color-mix(in_srgb,var(--color-surface-2)_45%,transparent)] ${
                inMonth ? "" : "bg-[color-mix(in_srgb,var(--color-bg)_35%,transparent)]"
              } ${key === selected ? "bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]" : ""}`}
            >
              <div className="mb-1 flex items-center justify-center">
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    isToday
                      ? "bg-[#1a73e8] text-white"
                      : inMonth
                        ? "text-ink"
                        : "text-dim"
                  }`}
                >
                  {Number(key.slice(8, 10))}
                </span>
              </div>
              <div className="space-y-1">
                {dayTasks.slice(0, 3).map((task) => {
                  const c = taskColor(task);
                  const done = task.status === "COMPLETED";
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onEditTask(task); }}
                      className="gcal-event"
                      style={{
                        background: done ? hexToRgba(c, 0.12) : hexToRgba(c, 0.22),
                        color: done ? "var(--color-dim)" : "var(--color-ink)",
                        borderLeft: `3px solid ${c}`,
                        textDecoration: done ? "line-through" : "none",
                      }}
                      title={task.title}
                    >
                      {task.hasDueTime && task.dueDate ? (
                        <span className="opacity-80 tabular-nums">
                          {new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit" }).format(new Date(task.dueDate))}
                        </span>
                      ) : null}
                      <span className="truncate">{task.title}</span>
                    </button>
                  );
                })}
                {hidden > 0 && <p className="px-1.5 text-[10px] font-semibold text-dim">+{hidden} more</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
