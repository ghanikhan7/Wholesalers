import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { getDb } from "@/src/lib/db";
import { createSession, SESSION_COOKIE } from "@/src/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (email.length > 160 || password.length > 200 || !email || !password) {
      return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
    }
    const prisma = await getDb();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user?.active || !(await compare(password, user.passwordHash))) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    const session = await createSession(user.id);
    const response = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    response.cookies.set(SESSION_COOKIE, session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && process.env.SESSION_COOKIE_SECURE !== "false",
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });
    await prisma.auditLog.create({ data: { userId: user.id, action: "login", entity: "session", detail: "CRM sign in" } });
    return response;
  } catch {
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}
