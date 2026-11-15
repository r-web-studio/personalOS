import { prisma } from "@personal-os/db";
import { preferencesSchema } from "@personal-os/core";
import { ok, parseBody, handleRouteError, requireUser } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireUser();
    const preferences = await prisma.preferences.findUnique({
      where: { userId: user.sub },
    });
    return ok({ preferences });
  } catch (e) {
    return handleRouteError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const data = await parseBody(preferencesSchema, req);

    const preferences = await prisma.preferences.upsert({
      where: { userId: user.sub },
      create: { userId: user.sub, ...data },
      update: data,
    });
    return ok({ preferences });
  } catch (e) {
    return handleRouteError(e);
  }
}
