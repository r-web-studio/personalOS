import { prisma } from "@personal-os/db";
import { ok, requireUser, handleRouteError } from "@/lib/api";

export async function GET() {
  try {
    const session = await requireUser();
    const user = await prisma.user.findUnique({
      where: { id: session.sub },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    if (!user) return ok({ user: null });
    return ok({ user });
  } catch (e) {
    return handleRouteError(e);
  }
}
