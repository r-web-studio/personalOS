import { prisma } from "@personal-os/db";
import { requireUser, handleRouteError } from "@/lib/api";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const userSession = await requireUser();
    const userId = userSession.sub;

    const [
      user,
      taskCategories,
      tasks,
      folders,
      tags,
      notes,
      financeCategories,
      transactions,
      budgets,
      prayerOverrides,
      prayerLogs,
      monthlyReviews,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
          preferences: true,
        },
      }),
      prisma.taskCategory.findMany({ where: { userId } }),
      prisma.task.findMany({
        where: { userId },
        orderBy: { createdAt: "asc" },
      }),
      prisma.folder.findMany({ where: { userId } }),
      prisma.tag.findMany({ where: { userId } }),
      prisma.note.findMany({
        where: { userId },
        include: {
          tags: { include: { tag: true } },
          taskLinks: true,
        },
      }),
      prisma.category.findMany({ where: { userId } }),
      prisma.transaction.findMany({
        where: { userId },
        orderBy: { occurredAt: "asc" },
      }),
      prisma.budget.findMany({ where: { userId } }),
      prisma.prayerTimeOverride.findMany({ where: { userId } }),
      prisma.prayerLog.findMany({ where: { userId } }),
      prisma.monthlyReview.findMany({ where: { userId } }),
    ]);

    const backup = {
      version: "1.0.0",
      exportedAt: new Date().toISOString(),
      user: {
        email: user?.email,
        name: user?.name,
        preferences: user?.preferences,
      },
      taskCategories,
      tasks,
      folders,
      tags,
      notes: notes.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        folderId: n.folderId,
        pinned: n.pinned,
        archived: n.archived,
        tags: n.tags.map((t) => t.tag.name),
        linkedTaskIds: n.taskLinks.map((tl) => tl.taskId),
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
      })),
      financeCategories,
      transactions: transactions.map((t) => ({
        ...t,
        amount: Number(t.amount),
      })),
      budgets: budgets.map((b) => ({
        ...b,
        amount: Number(b.amount),
      })),
      prayerOverrides,
      prayerLogs,
      monthlyReviews,
    };

    const dateStr = new Date().toISOString().split("T")[0];
    const filename = `personal-os-backup-${dateStr}.json`;

    return new NextResponse(JSON.stringify(backup, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
