import { createHash, randomBytes } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import type { Role } from "@/src/generated/prisma/client";
import { getDb, isEphemeralDemoDb } from "@/src/lib/db";

export const SESSION_COOKIE = "meridian_session";
const SESSION_DAYS = 14;

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function getDemoJwtKey() {
  const secret = process.env.SESSION_SECRET || "meridian-demo-ephemeral-session-key-2026";
  return new TextEncoder().encode(secret);
}

export async function createSession(userId: string) {
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  if (isEphemeralDemoDb()) {
    const token = await new SignJWT({ uid: userId })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(expiresAt)
      .sign(getDemoJwtKey());
    return { token, expiresAt };
  }
  const prisma = await getDb();
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({ data: { tokenHash: hash(token), userId, expiresAt } });
  return { token, expiresAt };
}

export async function revokeSession(token?: string) {
  if (!token || isEphemeralDemoDb()) return;
  const prisma = await getDb();
  await prisma.session.deleteMany({ where: { tokenHash: hash(token) } });
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const prisma = await getDb();
  if (isEphemeralDemoDb()) {
    try {
      const { payload } = await jwtVerify(token, getDemoJwtKey());
      const userId = typeof payload.uid === "string" ? payload.uid : "";
      if (!userId) return null;
      const user = await prisma.user.findUnique({ where: { id: userId } });
      return user?.active ? user : null;
    } catch {
      return null;
    }
  }
  const session = await prisma.session.findUnique({
    where: { tokenHash: hash(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt <= new Date() || !session.user.active) return null;
  return session.user;
}

export const permissions: Record<Role, string[]> = {
  SUPER_ADMIN: ["*"],
  SALES_MANAGER: ["dashboard", "leads", "customers", "products", "quotations", "orders", "inventory:read", "inventory:write", "tasks", "reports", "team:read"],
  SALES_REPRESENTATIVE: ["dashboard", "leads", "customers", "quotations", "orders", "tasks"],
  OPERATIONS_STAFF: ["dashboard", "customers:read", "products", "orders:read", "inventory:read", "inventory:write", "tasks"],
};

export function canAccess(role: Role, resource: string, write = false) {
  const allowed = permissions[role];
  if (allowed.includes("*")) return true;
  const capability = write ? `${resource}:write` : `${resource}:read`;
  return allowed.includes(resource) || allowed.includes(capability) || (!write && allowed.includes(`${resource}:write`));
}
