import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { prisma } from "./db";

const COOKIE = "admin_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dni – panel na telefonie nie powinien wylogowywać co chwilę

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Ustaw SESSION_SECRET (min. 32 znaki)");
  return new TextEncoder().encode(s);
}

export interface Session {
  userId: string;
  name: string;
  role: Role;
}

export async function login(email: string, password: string): Promise<boolean> {
  const user = await prisma.adminUser.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return false;
  const token = await new SignJWT({ name: user.name, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE });
  return true;
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { userId: payload.sub!, name: String(payload.name), role: payload.role as Role };
  } catch {
    return null;
  }
}

export async function requireAdmin(role?: Role): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (role === "OWNER" && s.role !== "OWNER") redirect("/admin");
  return s;
}
