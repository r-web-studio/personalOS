import { NextResponse } from "next/server";
import { prisma } from "@personal-os/db";
import { taskCreateSchema, tashkentDayStart, tashkentDayEnd } from "@personal-os/core";
import type { Prisma } from "@personal-os/db";
import { ok, parseBody, handleRouteError, requireUser, ApiError } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(taskCreateSchema, req);

    if (data.parentId) {
      const parent = await prisma.task.findFirst({
        where: { id: data.parentId, userId: user.sub },
        select: { id: true },
      });
      if (!parent) throw new ApiError(404, "Parent task not found");
    }
    if (data.categoryId) {
      const cat = await prisma.taskCategory.findFirst({
        where: { id: data.categoryId, userId: user.sub },
        select: { id: true },
      });
      if (!cat) throw new ApiError(404, "Category not found");
    }

    const task = await prisma.task.create({
      data: {
        userId: user.sub,
        title: data.title,
        description: data.description ?? null,
        priority: data.priority,
        categoryId: data.categoryId ?? null,
        color: data.color ?? null,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        hasDueTime: data.hasDueTime,
        parentId: data.parentId ?? null,
        isRoutine: data.isRoutine,
        recurrenceUnit: data.recurrenceUnit,
        recurrenceInterval: data.recurrenceInterval,
        recurrenceDays: data.recurrenceDays,
        recurrenceEndAt: data.recurrenceEndAt ? new Date(data.recurrenceEndAt) : null,
      },
    });
    return ok({ task }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const p = url.searchParams;
    const take = Math.min(Number(p.get("take") ?? 50) || 50, 200);

    const where: Prisma.TaskWhereInput = { userId: user.sub };
    const parentIdRaw = p.get("parentId");
    if (parentIdRaw !== null) {
      where.parentId = parentIdRaw === "none" ? null : parentIdRaw;
    } else {
      where.parentId = null;
    }

    const from = p.get("from");
    const to = p.get("to");
    if (from || to) {
      where.dueDate = {
        ...(from && { gte: tashkentDayStart(from) }),
        ...(to && { lte: tashkentDayEnd(to) }),
      };
    }
    if (p.get("undated") === "1") where.dueDate = null;

    const status = p.get("status");
    if (status) {
      const list = status.split(",").filter(Boolean) as Array<
        "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"
      >;
      if (list.length > 0) where.status = { in: list };
    } else if (p.get("includeCompleted") !== "1") {
      where.status = { notIn: ["COMPLETED", "CANCELLED"] };
    }

    const categoryId = p.get("categoryId");
    if (categoryId) where.categoryId = categoryId;

    const q = p.get("q")?.trim();
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    if (p.get("routine") === "1") where.isRoutine = true;
    const recurring = p.get("recurring");
    if (recurring === "1") where.recurrenceUnit = { not: "NONE" };
    else if (recurring === "0") where.recurrenceUnit = "NONE";

    const tasks = await prisma.task.findMany({
      where,
      orderBy: [{ dueDate: "asc" }, { order: "asc" }, { createdAt: "desc" }],
      take,
      include: {
        category: true,
        subtasks: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            dueDate: true,
            order: true,
          },
        },
      },
    });
    return ok({ tasks });
  } catch (e) {
    return handleRouteError(e);
  }
}
