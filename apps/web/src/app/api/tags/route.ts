import { NextResponse } from "next/server";
import { prisma } from "@personal-os/db";
import { ok, handleRouteError, requireUser } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireUser();
    const tags = await prisma.tag.findMany({
      where: { userId: user.sub },
      orderBy: { name: "asc" },
      include: { _count: { select: { noteTags: true } } },
    });
    return ok({
      tags: tags.map((t) => ({
        id: t.id,
        name: t.name,
        color: t.color,
        noteCount: t._count.noteTags,
      })),
    });
  } catch (e) {
    return handleRouteError(e);
  }
}
