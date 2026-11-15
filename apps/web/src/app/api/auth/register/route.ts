import bcrypt from "bcryptjs";
import { prisma } from "@personal-os/db";
import {
  registerSchema,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_TASK_CATEGORIES,
} from "@personal-os/core";
import { ok, parseBody, handleRouteError, ApiError } from "@/lib/api";
import { createSession } from "@/lib/auth/session";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = clientIp(req);
    if (!rateLimit(`register:${ip}`, 5)) {
      throw new ApiError(429, "Too many attempts — try again in a minute");
    }
    const data = await parseBody(registerSchema, req);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new ApiError(409, "An account with this email already exists");

    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        name: data.name ?? null,
        passwordHash,
        preferences: { create: {} },
        categories: {
          create: [
            ...DEFAULT_EXPENSE_CATEGORIES.map((c, i) => ({
              name: c.name,
              kind: "EXPENSE" as const,
              color: c.color,
              isSystem: true,
              order: i,
            })),
            ...DEFAULT_INCOME_CATEGORIES.map((c, i) => ({
              name: c.name,
              kind: "INCOME" as const,
              color: c.color,
              isSystem: true,
              order: i,
            })),
          ],
        },
        taskCategories: {
          create: DEFAULT_TASK_CATEGORIES.map((c, i) => ({
            name: c.name,
            color: c.color,
            order: i,
          })),
        },
      },
    });

    await createSession(user);
    return ok({ id: user.id, email: user.email, name: user.name });
  } catch (e) {
    return handleRouteError(e);
  }
}
