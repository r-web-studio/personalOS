import { addDaysKey, weekdayMon0, tashkentDayKey } from "@personal-os/core";

export type TaskStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type RecurrenceUnit = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type PlannerView = "day" | "week" | "month";

export type SubtaskDto = {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  order: number;
};

export type TaskDto = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  hasDueTime: boolean;
  isRoutine: boolean;
  recurrenceUnit: RecurrenceUnit;
  recurrenceInterval: number;
  recurrenceDays: number[];
  recurrenceEndAt: string | null;
  categoryId: string | null;
  color?: string | null;
  category?: { id?: string; name: string; color: string | null } | null;
  subtasks?: SubtaskDto[];
};

export const CALENDAR_COLOR_PALETTES = [
  { id: "google", name: "Google", colors: ["#039BE5", "#7986CB", "#33B679", "#8E24AA", "#E67C73", "#F6BF26", "#F4511E", "#616161"] },
  { id: "ocean", name: "Ocean", colors: ["#0B57D0", "#1A73E8", "#4FC3F7", "#00897B", "#26A69A", "#7E57C2", "#5C6BC0", "#455A64"] },
  { id: "sunset", name: "Sunset", colors: ["#D93025", "#F4511E", "#FB8C00", "#F6BF26", "#C2185B", "#8E24AA", "#6D4C41", "#546E7A"] },
  { id: "forest", name: "Forest", colors: ["#0F9D58", "#33B679", "#7CB342", "#C0CA33", "#00897B", "#00695C", "#795548", "#607D8B"] },
  { id: "purple", name: "Purple", colors: ["#AB47BC", "#CE93D8", "#E1BEE7", "#FFCDD2", "#F8BBD0", "#E8A87C", "#FFF9C4", "#C5E1A5"] },
  { id: "sunrise", name: "Sunrise", colors: ["#FF8A65", "#FFC26F", "#FFE0B2", "#A1C4FD", "#A9CCE3", "#DEE2E6", "#EBF5FB", "#F0F4C3"] },
  { id: "rainbow", name: "Rainbow", colors: ["#FF512F", "#F0932B", "#DD2C00", "#BA68C8", "#673AB7", "#1565C0", "#42A5F5", "#90A4AE"] },
] as const;

export function taskColor(task: Pick<TaskDto, "color" | "category">): string {
  return task.color ?? task.category?.color ?? CALENDAR_COLOR_PALETTES[0].colors[0];
}

export type CategoryDto = { id: string; name: string; color: string | null };

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function recurrenceLabel(
  unit: RecurrenceUnit,
  interval: number,
  days: number[],
): string | null {
  if (unit === "NONE") return null;
  const iv = Math.max(1, interval);
  switch (unit) {
    case "DAILY":
      return iv > 1 ? `Every ${iv} days` : "Daily";
    case "WEEKLY": {
      const base = iv > 1 ? `Every ${iv} weeks` : "Weekly";
      return days.length > 0
        ? `${base} on ${[...days].sort((a, b) => a - b).map((d) => WEEKDAY_LABELS[d]).join(", ")}`
        : base;
    }
    case "MONTHLY":
      return iv > 1 ? `Every ${iv} months` : "Monthly";
    case "YEARLY":
      return iv > 1 ? `Every ${iv} years` : "Yearly";
  }
}

/** Range of day keys covered by a view, anchored on a Tashkent day key. */
export function viewRange(view: PlannerView, anchor: string): { from: string; to: string } {
  if (view === "day") return { from: anchor, to: anchor };
  if (view === "week") {
    const monday = addDaysKey(anchor, -weekdayMon0(anchor));
    return { from: monday, to: addDaysKey(monday, 6) };
  }
  const [y, m] = anchor.split("-").map(Number);
  const first = `${y}-${pad2(m)}-01`;
  const gridStart = addDaysKey(first, -weekdayMon0(first));
  return { from: gridStart, to: addDaysKey(gridStart, 41) };
}

export function shiftAnchor(view: PlannerView, anchor: string, delta: number): string {
  if (view === "day") return addDaysKey(anchor, delta);
  if (view === "week") return addDaysKey(anchor, delta * 7);
  const [y, m, d] = anchor.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${pad2(nm)}-${pad2(Math.min(d, lastDay))}`;
}

const dayLabelFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent",
  weekday: "short",
  day: "numeric",
  month: "short",
});

export function formatDayLabel(dayKey: string): string {
  return dayLabelFmt.format(new Date(`${dayKey}T12:00:00+05:00`));
}

export function formatHeaderLabel(view: PlannerView, anchor: string): string {
  const [y, m, d] = anchor.split("-").map(Number);
  if (view === "day") {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(`${anchor}T12:00:00+05:00`));
  }
  if (view === "week") {
    const { from, to } = viewRange("week", anchor);
    const startLabel = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent",
      day: "numeric",
      month: "short",
    }).format(new Date(`${from}T12:00:00+05:00`));
    const endLabel = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(`${to}T12:00:00+05:00`));
    return `${startLabel} – ${endLabel}`;
  }
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    month: "long",
    year: "numeric",
  }).format(new Date(`${y}-${pad2(m)}-15T12:00:00+05:00`));
}

export function dueLabel(task: Pick<TaskDto, "dueDate" | "hasDueTime">): string | null {
  if (!task.dueDate) return null;
  const d = new Date(task.dueDate);
  if (task.hasDueTime) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  }
  return formatDayLabel(tashkentDayKey(d));
}

export function isOverdue(task: Pick<TaskDto, "dueDate" | "status">): boolean {
  if (!task.dueDate || task.status === "COMPLETED" || task.status === "CANCELLED") return false;
  return new Date(task.dueDate).getTime() < Date.now();
}
