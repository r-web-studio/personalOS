import { NextResponse } from "next/server";
import { prisma } from "@personal-os/db";
import { noteSchema } from "@personal-os/core";
import type { Prisma } from "@personal-os/db";
import { ok, parseBody, handleRouteError, requireUser, ApiError } from "@/lib/api";

const noteInclude = {
  tags: { include: { tag: true } },
  taskLinks: {
    include: { task: { select: { id: true, title: true, status: true, dueDate: true } } },
  },
  folder: { select: { id: true, name: true } },
} satisfies Prisma.NoteInclude;

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const p = url.searchParams;
    const take = Math.min(Number(p.get("take") ?? 100) || 100, 200);

    const where: Prisma.NoteWhereInput = { userId: user.sub };

    const folderId = p.get("folderId");
    if (folderId === "none") where.folderId = null;
    else if (folderId) where.folderId = folderId;

    if (p.get("archived") === "1") where.archived = true;
    else where.archived = false;
    if (p.get("pinned") === "1") where.pinned = true;

    const tag = p.get("tag")?.trim();
    if (tag) where.tags = { some: { tag: { name: tag, userId: user.sub } } };

    const q = p.get("q")?.trim();
    if (q) {
      where.AND = [
        {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { content: { contains: q, mode: "insensitive" } },
          ],
        },
      ];
    }

    const notes = await prisma.note.findMany({
      where,
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      take,
      include: noteInclude,
    });

    const shaped = notes.map((n) => ({
      ...n,
      tagNames: n.tags.map((t) => t.tag.name),
      tags: undefined,
      linkedTaskIds: n.taskLinks.map((l) => l.taskId),
      taskLinks: undefined,
      preview: n.content.replace(/[#>*`\-[\]()]/g, "").slice(0, 160),
    }));
    return ok({ notes: shaped });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(noteSchema, req);

    if (data.folderId) {
      const folder = await prisma.folder.findFirst({
        where: { id: data.folderId, userId: user.sub },
        select: { id: true },
      });
      if (!folder) throw new ApiError(404, "Folder not found");
    }

    const note = await prisma.note.create({
      data: {
        userId: user.sub,
        title: data.title,
        content: data.content,
        folderId: data.folderId ?? null,
        pinned: data.pinned,
        archived: data.archived,
      },
      include: noteInclude,
    });

    if (data.tagNames.length > 0) {
      for (const name of data.tagNames) {
        const tag = await prisma.tag.upsert({
          where: { userId_name: { userId: user.sub, name } },
          create: { userId: user.sub, name },
          update: {},
        });
        await prisma.noteTag.create({ data: { noteId: note.id, tagId: tag.id } });
      }
    }
    if (data.linkedTaskIds && data.linkedTaskIds.length > 0) {
      const tasks = await prisma.task.findMany({
        where: { id: { in: data.linkedTaskIds }, userId: user.sub },
        select: { id: true },
      });
      for (const t of tasks) {
        await prisma.noteTaskLink.create({ data: { noteId: note.id, taskId: t.id } });
      }
    }

    const full = await prisma.note.findUniqueOrThrow({ where: { id: note.id }, include: noteInclude });
    return ok({ note: full }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
