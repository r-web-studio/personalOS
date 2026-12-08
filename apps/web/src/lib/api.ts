import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { getSession } from "@/lib/auth/session";
import type { SessionPayload } from "@/lib/auth/jwt";
import { Prisma } from "@personal-os/db";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function ok<T>(data: T, init?: ResponseInit): NextResponse<T> {
  return NextResponse.json(data, init);
}

export function fail(status: number, message: string): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export async function parseBody<S extends ZodType>(schema: S, req: Request): Promise<S extends ZodType<infer T> ? T : never> {
  const { data } = await parsePatch(schema, req);
  return data;
}

/**
 * Parse a partial-update body and report which keys were actually present.
 *
 * Zod 4's `.partial()` keeps `.default()` values (parse({}) returns them), so
 * `data.x !== undefined` cannot distinguish "absent" from "reset to default".
 * Use `has(key)` for PATCH routes to avoid overwriting DB fields with defaults.
 */
export async function parsePatch<S extends ZodType>(
  schema: S,
  req: Request,
): Promise<{ data: S extends ZodType<infer T> ? T : never; has: (key: string) => boolean }> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError(400, "Invalid JSON body");
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ApiError(400, first ? `${first.path.join(".")}: ${first.message}` : "Invalid input");
  }
  const raw: Record<string, unknown> =
    typeof json === "object" && json !== null ? (json as Record<string, unknown>) : {};
  return {
    data: result.data as S extends ZodType<infer T> ? T : never,
    has: (key: string) => Object.prototype.hasOwnProperty.call(raw, key),
  };
}

export async function requireUser(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "Not authenticated");
  return session;
}

export function handleRouteError(error: unknown): NextResponse {
  if (error instanceof ApiError) return fail(error.status, error.message);
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return fail(400, first ? `${first.path.join(".")}: ${first.message}` : "Invalid input");
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return fail(409, "A record with this value already exists");
    if (error.code === "P2025") return fail(404, "Record not found");
    console.error("[api] prisma error", error.code, error.message);
    return fail(500, "Database error");
  }
  console.error("[api] unexpected error", error);
  return fail(500, "Internal server error");
}
