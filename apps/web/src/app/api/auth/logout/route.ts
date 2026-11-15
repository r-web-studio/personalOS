import { ok, handleRouteError } from "@/lib/api";
import { destroySession } from "@/lib/auth/session";

export async function POST() {
  try {
    await destroySession();
    return ok({ success: true });
  } catch (e) {
    return handleRouteError(e);
  }
}
