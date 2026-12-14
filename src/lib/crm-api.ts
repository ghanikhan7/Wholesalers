import { NextResponse } from "next/server";
import type { Role, User } from "@/src/generated/prisma/client";
import { canAccess, getSessionUser } from "@/src/lib/auth";
import { getDb } from "@/src/lib/db";

export type SafeUser = Pick<User, "id" | "name" | "email" | "role" | "active">;

export async function authorize(resource: string, write = false) {
  const user = await getSessionUser();
  if (!user) return { user: null, prisma: null, response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  if (!canAccess(user.role as Role, resource, write)) return { user: null, prisma: null, response: NextResponse.json({ error: "You do not have permission for this action." }, { status: 403 }) };
  const prisma = await getDb();
  return { user, prisma, response: null };
}

export async function audit(userId: string, action: string, entity: string, entityId?: string, detail?: string, customerId?: string) {
  const prisma = await getDb();
  await prisma.auditLog.create({ data: { userId, action, entity, entityId, detail } });
  if (customerId) await prisma.activity.create({ data: { userId, customerId, kind: entity, title: `${action} ${entity}`, details: detail } });
}

export function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function getError(error: unknown) {
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return "The request could not be completed.";
}
