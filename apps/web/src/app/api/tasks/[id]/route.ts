import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@personal-os/db";
import { taskUpdateSchema, nextDueAfter, recurrenceAnchor } from "@personal-os/core";
import type { Prisma } from "@personal-os/db";
import { ok, parsePatch, handleRouteError, requireUser, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

async function assertNoCycle(taskId: string, userId: string, newParentId: string) {
  if (taskId === newParentId) throw new ApiError(400, "A task cannot be its own parent");
  let cursor: string | null = newParentId;
  const seen = new Set<string>();
  while (cursor && !seen.has(cursor)) {
    if (cursor === taskId) throw new ApiError(400, "Cannot move a task under its own descendant");
    seen.add(cursor);
    const node: { parentId: string | null } | null = await prisma.task.findFirst({
      where: { id: cursor, userId },
      select: { parentId: true },
    });
    cursor = node?.parentId ?? null;
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { data, has } = await parsePatch(taskUpdateSchema, req);

    const existing = await prisma.task.findFirst({
      where: { id, userId: user.sub },
    });
    if (!existing) throw new ApiError(404, "Task not found");

    if (data.parentId !== undefined && data.parentId !== null) {
      const parent = await prisma.task.findFirst({
        where: { id: data.parentId, userId: user.sub },
        select: { id: true },
      });
      if (!parent) throw new ApiError(404, "Parent task not found");
      await assertNoCycle(id, user.sub, data.parentId);
    }
    if (data.categoryId) {
      const cat = await prisma.taskCategory.findFirst({
        where: { id: data.categoryId, userId: user.sub },
        select: { id: true },
      });
      if (!cat) throw new ApiError(404, "Category not found");
    }

    const completing =
      data.status === "COMPLETED" && existing.status !== "COMPLETED";

    const task = await prisma.task.update({
      where: { id },
      data: {
        ...(completing && existing.seriesId === null && { seriesId: id }),
        ...(has("title") && { title: data.title }),
        ...(has("description") && { description: data.description ?? null }),
        ...(has("color") && { color: data.color ?? null }),
        ...(has("status") &&
          data.status !== undefined && {
            status: data.status,
            completedAt: data.status === "COMPLETED" ? new Date() : null,
          }),
        ...(has("priority") && { priority: data.priority }),
        ...(has("categoryId") && { categoryId: data.categoryId ?? null }),
        ...(has("parentId") && { parentId: data.parentId ?? null }),
        ...(has("dueDate") && {
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
        }),
        ...(has("hasDueTime") && { hasDueTime: data.hasDueTime }),
        ...(has("order") && { order: data.order }),
        ...(has("isRoutine") && { isRoutine: data.isRoutine }),
        ...(has("recurrenceUnit") && { recurrenceUnit: data.recurrenceUnit }),
        ...(has("recurrenceInterval") && { recurrenceInterval: data.recurrenceInterval }),
        ...(has("recurrenceDays") && { recurrenceDays: data.recurrenceDays }),
        ...(has("recurrenceEndAt") && {
          recurrenceEndAt: data.recurrenceEndAt ? new Date(data.recurrenceEndAt) : null,
        }),
      },
    });

    // Spawn the next occurrence of a recurring task when it is completed.
    let spawned: Prisma.TaskGetPayload<object> | null = null;
    if (completing && task.recurrenceUnit !== "NONE") {
      const now = new Date();
      const next = recurrenceAnchor(task.dueDate, now);
      const nextDue = nextDueAfter(
        next,
        task.recurrenceUnit,
        task.recurrenceInterval,
        task.recurrenceDays,
      );
      const withinEnd = nextDue && (!task.recurrenceEndAt || nextDue <= task.recurrenceEndAt);
      if (nextDue && withinEnd) {
        const seriesId = task.seriesId ?? task.id;
        spawned = await prisma.task.create({
          data: {
            userId: user.sub,
            title: task.title,
            description: task.description,
            priority: task.priority,
            categoryId: task.categoryId,
            color: task.color,
            parentId: task.parentId,
            isRoutine: task.isRoutine,
            recurrenceUnit: task.recurrenceUnit,
            recurrenceInterval: task.recurrenceInterval,
            recurrenceDays: task.recurrenceDays,
            recurrenceEndAt: task.recurrenceEndAt,
            seriesId,
            dueDate: task.dueDate ? nextDue : null,
            hasDueTime: task.hasDueTime,
            order: task.order,
          },
        });
      }
    }

    return ok({ task, spawned });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const existing = await prisma.task.findFirst({
      where: { id, userId: user.sub },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Task not found");
    await prisma.task.delete({ where: { id } });
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
