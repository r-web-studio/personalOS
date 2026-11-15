import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@personal-os/db";
import { ok, parseBody, handleRouteError, requireUser, ApiError } from "@/lib/api";

const folderCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  parentId: z.string().cuid().nullish(),
  order: z.number().int().min(0).max(9999).optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const folders = await prisma.folder.findMany({
      where: { userId: user.sub },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      include: { _count: { select: { notes: true, children: true } } },
    });
    return ok({ folders });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(folderCreateSchema, req);
    if (data.parentId) {
      const parent = await prisma.folder.findFirst({
        where: { id: data.parentId, userId: user.sub },
        select: { id: true },
      });
      if (!parent) throw new ApiError(404, "Parent folder not found");
    }
    const folder = await prisma.folder.create({
      data: {
        userId: user.sub,
        name: data.name,
        parentId: data.parentId ?? null,
        ...(data.order !== undefined && { order: data.order }),
      },
      include: { _count: { select: { notes: true, children: true } } },
    });
    return ok({ folder }, { status: 201 });
  } catch (e) {
    return handleRouteError(e);
  }
}
