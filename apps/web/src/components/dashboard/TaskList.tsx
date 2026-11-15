"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type TaskDto = {
  id: string;
  title: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  dueDate: Date | string | null;
  hasDueTime: boolean;
  category?: { name: string; color: string | null } | null;
};

const PRIORITY_DOT: Record<TaskDto["priority"], string> = {
  URGENT: "bg-danger",
  HIGH: "bg-warning",
  MEDIUM: "bg-accent",
  LOW: "bg-dim",
};

function formatDue(task: TaskDto): string | null {
  if (!task.dueDate) return null;
  const d = new Date(task.dueDate);
  if (task.hasDueTime) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  }
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    day: "numeric",
    month: "short",
  }).format(d);
}

export function TaskList({ tasks }: { tasks: TaskDto[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggle(task: TaskDto) {
    setBusyId(task.id);
    try {
      const next = task.status === "COMPLETED" ? "PENDING" : "COMPLETED";
      await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <ul className="divide-y divide-border">
      {tasks.map((task) => {
        const done = task.status === "COMPLETED";
        const due = formatDue(task);
        return (
          <li key={task.id} className="flex items-center gap-3 py-2.5">
            <button
              onClick={() => toggle(task)}
              disabled={busyId === task.id}
              aria-label={done ? "Mark as pending" : "Mark as completed"}
              className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                done
                  ? "border-success bg-success/20"
                  : "border-border-strong hover:border-accent"
              }`}
              style={{ width: 18, height: 18 }}
            >
              {done && (
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path
                    d="M1.5 5.5L4 8L8.5 2.5"
                    stroke="var(--color-success)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
            <span
              className={`flex-1 truncate text-sm ${
                done ? "text-dim line-through" : "text-ink"
              }`}
              title={task.title}
            >
              {task.title}
            </span>
            {task.category && (
              <span className="hidden text-xs text-dim sm:inline">
                {task.category.name}
              </span>
            )}
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`}
              title={`Priority: ${task.priority.toLowerCase()}`}
            />
            {due && <span className="shrink-0 text-xs text-dim">{due}</span>}
          </li>
        );
      })}
    </ul>
  );
}
