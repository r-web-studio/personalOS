import bcrypt from "bcryptjs";
import { prisma } from "@personal-os/db";
import { loginSchema } from "@personal-os/core";
import { ok, parseBody, handleRouteError, ApiError } from "@/lib/api";
import { createSession } from "@/lib/auth/session";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    const data = await parseBody(loginSchema, req);
    const key = `login:${ip}:${data.email}`;
    if (!rateLimit(key, 10)) {
      throw new ApiError(429, "Too many attempts — try again in a minute");
    }

    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user) throw new ApiError(401, "Invalid email or password");

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) throw new ApiError(401, "Invalid email or password");

    await createSession(user);
    return ok({ id: user.id, email: user.email, name: user.name });
  } catch (e) {
    return handleRouteError(e);
  }
}
