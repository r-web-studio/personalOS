import { NextResponse } from "next/server";
import { prisma } from "@personal-os/db";
import { noteSchema } from "@personal-os/core";
import type { Prisma } from "@personal-os/db";
import { ok, parsePatch, handleRouteError, requireUser, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

const noteInclude = {
  tags: { include: { tag: true } },
  taskLinks: {
    include: { task: { select: { id: true, title: true, status: true, dueDate: true } } },
  },
  folder: { select: { id: true, name: true } },
} satisfies Prisma.NoteInclude;

async function syncTags(noteId: string, userId: string, tagNames: string[]) {
  await prisma.noteTag.deleteMany({ where: { noteId } });
  const unique = [...new Set(tagNames.map((n) => n.trim()).filter(Boolean))];
  for (const name of unique.slice(0, 20)) {
    const tag = await prisma.tag.upsert({
      where: { userId_name: { userId, name } },
      create: { userId, name },
      update: {},
    });
    await prisma.noteTag.create({ data: { noteId, tagId: tag.id } });
  }
}

async function syncTaskLinks(noteId: string, userId: string, taskIds: string[]) {
  await prisma.noteTaskLink.deleteMany({ where: { noteId } });
  const unique = [...new Set(taskIds)];
  if (unique.length === 0) return;
  const tasks = await prisma.task.findMany({
    where: { id: { in: unique }, userId },
    select: { id: true },
  });
  for (const t of tasks) {
    await prisma.noteTaskLink.create({ data: { noteId, taskId: t.id } });
  }
}

export async function GET(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const note = await prisma.note.findFirst({
      where: { id, userId: user.sub },
      include: noteInclude,
    });
    if (!note) throw new ApiError(404, "Note not found");
    return ok({ note });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const { data, has } = await parsePatch(noteSchema.partial(), req);

    const existing = await prisma.note.findFirst({
      where: { id, userId: user.sub },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Note not found");

    if (data.folderId) {
      const folder = await prisma.folder.findFirst({
        where: { id: data.folderId, userId: user.sub },
        select: { id: true },
      });
      if (!folder) throw new ApiError(404, "Folder not found");
    }

    await prisma.note.update({
      where: { id },
      data: {
        ...(has("title") && { title: data.title ?? "" }),
        ...(has("content") && { content: data.content ?? "" }),
        ...(has("folderId") && { folderId: data.folderId ?? null }),
        ...(has("pinned") && { pinned: data.pinned ?? false }),
        ...(has("archived") && { archived: data.archived ?? false }),
      },
    });
    if (has("tagNames")) await syncTags(id, user.sub, data.tagNames ?? []);
    if (has("linkedTaskIds")) await syncTaskLinks(id, user.sub, data.linkedTaskIds ?? []);

    const note = await prisma.note.findUniqueOrThrow({ where: { id }, include: noteInclude });
    return ok({ note });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const existing = await prisma.note.findFirst({
      where: { id, userId: user.sub },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Note not found");
    await prisma.note.delete({ where: { id } });
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
