import Link from "next/link";
import { prisma } from "@personal-os/db";
import { getSession } from "@/lib/auth/session";
import {
  resolveLocation,
  tashkentDayKey,
  tashkentDayStart,
  tashkentDayEnd,
  tashkentParts,
} from "@personal-os/core";
import { QuickAdd } from "@/components/dashboard/QuickAdd";
import { TaskList } from "@/components/dashboard/TaskList";

export const dynamic = "force-dynamic";

function greeting(hour: number, name?: string | null): string {
  const who = name ? `, ${name}` : "";
  if (hour < 5) return `Good night${who}`;
  if (hour < 12) return `Good morning${who}`;
  if (hour < 17) return `Good afternoon${who}`;
  return `Good evening${who}`;
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) return null;

  const todayKey = tashkentDayKey();
  const dayStart = tashkentDayStart(todayKey);
  const dayEnd = tashkentDayEnd(todayKey);
  const now = new Date();
  const { hour, minute } = tashkentParts(now);

  const [user, preferences, dueToday, completedToday, overdue, upcoming, spent] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.sub },
        select: { name: true },
      }),
      prisma.preferences.findUnique({ where: { userId: session.sub } }),
      prisma.task.findMany({
        where: {
          userId: session.sub,
          dueDate: { gte: dayStart, lt: dayEnd },
          status: { not: "CANCELLED" },
        },
        orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
        include: { category: true },
      }),
      prisma.task.count({
        where: {
          userId: session.sub,
          completedAt: { gte: dayStart, lt: dayEnd },
        },
      }),
      prisma.task.findMany({
        where: {
          userId: session.sub,
          dueDate: { lt: dayStart },
          status: { in: ["PENDING", "IN_PROGRESS"] },
        },
        orderBy: { dueDate: "asc" },
        take: 5,
      }),
      prisma.task.findMany({
        where: {
          userId: session.sub,
          dueDate: { gte: now },
          status: { in: ["PENDING", "IN_PROGRESS"] },
        },
        orderBy: { dueDate: "asc" },
        take: 5,
        include: { category: true },
      }),
      prisma.transaction.aggregate({
        where: {
          userId: session.sub,
          type: "EXPENSE",
          occurredAt: { gte: dayStart, lt: dayEnd },
        },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

  const location = resolveLocation(preferences?.regionCode, preferences?.cityCode);
  const dueTotal = dueToday.length;
  const dueDone = dueToday.filter((t) => t.status === "COMPLETED").length;
  const progress = dueTotal === 0 ? 0 : Math.round((dueDone / dueTotal) * 100);
  const spentToday = Number(spent._sum.amount ?? 0);

  const dateLabel = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{dateLabel}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {greeting(hour, user?.name ?? session.name)}
          </h1>
        </div>
        <Link
          href="/settings"
          className="rounded-full border border-border px-3 py-1 text-xs text-muted transition-colors hover:border-border-strong hover:text-ink"
        >
          {location ? location.label : "Select your city →"}
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left column */}
        <div className="space-y-4 lg:col-span-2">
          {/* Daily progress */}
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-muted">Daily progress</h2>
              <span className="text-sm font-semibold text-accent">{progress}%</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">
              <span>
                <span className="font-semibold text-ink">{dueDone}</span>/
                {dueTotal} due today completed
              </span>
              <span>
                <span className="font-semibold text-ink">{completedToday}</span>{" "}
                completed today
              </span>
              <span>
                <span className="font-semibold text-danger">{overdue.length}</span>{" "}
                overdue
              </span>
            </div>
          </section>

          {/* Due today */}
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-medium text-muted">Due today</h2>
              <Link href="/planner" className="text-xs text-accent hover:underline">
                Open planner
              </Link>
            </div>
            {dueToday.length === 0 ? (
              <p className="py-2 text-sm text-dim">
                Nothing due today. Add a task below or enjoy the clear sky.
              </p>
            ) : (
              <TaskList tasks={dueToday} />
            )}
          </section>

          {/* Upcoming */}
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-medium text-muted">Upcoming</h2>
              <Link href="/planner" className="text-xs text-accent hover:underline">
                Open planner
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="py-2 text-sm text-dim">No upcoming tasks scheduled.</p>
            ) : (
              <TaskList tasks={upcoming} />
            )}
          </section>

          {overdue.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-3 text-sm font-medium text-muted">Overdue</h2>
              <TaskList tasks={overdue} />
            </section>
          )}
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <QuickAdd defaultDueDate={todayKey} />

          {/* Today summary */}
          <section className="card p-5">
            <h2 className="mb-3 text-sm font-medium text-muted">Today&apos;s summary</h2>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Tasks due</dt>
                <dd className="font-medium">{dueTotal}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Completed</dt>
                <dd className="font-medium text-success">{completedToday}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Spent today</dt>
                <dd className="font-medium">
                  {spentToday.toLocaleString("en-US")}{" "}
                  <span className="text-xs text-dim">
                    {spent._count > 0 ? preferences?.currency ?? "UZS" : ""}
                  </span>
                </dd>
              </div>
              {spent._count === 0 && (
                <p className="pt-1 text-xs text-dim">
                  No expenses recorded today.
                </p>
              )}
            </dl>
          </section>

          {/* Prayer times */}
          <section className="card p-5">
            <h2 className="mb-2 text-sm font-medium text-muted">Prayer times</h2>
            {location ? (
              <p className="text-sm text-dim">
                Today&apos;s times, logs and manual corrections are on the{" "}
                <Link href="/prayers" className="text-accent hover:underline">
                  Prayers
                </Link>{" "}
                page.
              </p>
            ) : (
              <p className="text-sm text-dim">
                Select your city in{" "}
                <Link href="/settings" className="text-accent hover:underline">
                  Settings
                </Link>{" "}
                to enable prayer times.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
