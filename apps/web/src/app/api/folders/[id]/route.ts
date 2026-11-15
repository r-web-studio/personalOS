import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@personal-os/db";
import { ok, parseBody, handleRouteError, requireUser, ApiError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

const folderUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  parentId: z.string().cuid().nullish(),
  order: z.number().int().min(0).max(9999).optional(),
});

export async function PATCH(req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const data = await parseBody(folderUpdateSchema, req);

    const existing = await prisma.folder.findFirst({
      where: { id, userId: user.sub },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Folder not found");

    if (data.parentId) {
      if (data.parentId === id) throw new ApiError(400, "A folder cannot be its own parent");
      let cursor: string | null = data.parentId;
      const seen = new Set<string>();
      while (cursor && !seen.has(cursor)) {
        if (cursor === id) throw new ApiError(400, "Cannot nest a folder under its own descendant");
        seen.add(cursor);
        const node: { parentId: string | null } | null = await prisma.folder.findFirst({
          where: { id: cursor, userId: user.sub },
          select: { parentId: true },
        });
        cursor = node?.parentId ?? null;
      }
    }

    const folder = await prisma.folder.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.parentId !== undefined && { parentId: data.parentId }),
        ...(data.order !== undefined && { order: data.order }),
      },
      include: { _count: { select: { notes: true, children: true } } },
    });
    return ok({ folder });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const existing = await prisma.folder.findFirst({
      where: { id, userId: user.sub },
      select: { id: true },
    });
    if (!existing) throw new ApiError(404, "Folder not found");
    // Notes survive (folderId -> null via SetNull); child folders are removed (Cascade).
    await prisma.folder.delete({ where: { id } });
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
