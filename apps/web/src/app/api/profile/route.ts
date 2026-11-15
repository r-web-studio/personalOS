import { prisma } from "@personal-os/db";
import { z } from "zod";
import { ok, parsePatch, handleRouteError, requireUser } from "@/lib/api";

const profileSchema = z.object({
  name: z.string().trim().max(80).nullish(),
  telegramUserId: z.string().trim().max(40).nullish(),
  telegramChatId: z.string().trim().max(40).nullish(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const profile = await prisma.user.findUnique({
      where: { id: user.sub },
      select: {
        id: true,
        email: true,
        name: true,
        telegramUserId: true,
        telegramChatId: true,
        createdAt: true,
      },
    });
    return ok({ user: profile });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const { data, has } = await parsePatch(profileSchema, req);

    const updateData: Record<string, unknown> = {};
    if (has("name")) updateData.name = data.name ?? null;
    if (has("telegramUserId")) updateData.telegramUserId = data.telegramUserId ?? null;
    if (has("telegramChatId")) updateData.telegramChatId = data.telegramChatId ?? null;

    const updated = await prisma.user.update({
      where: { id: user.sub },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        telegramUserId: true,
        telegramChatId: true,
      },
    });
    return ok({ user: updated });
  } catch (e) {
    return handleRouteError(e);
  }
}
