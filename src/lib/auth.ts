import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Role } from "@prisma/client";
import { prisma } from "./db";

const COOKIE = "admin_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dni – panel na telefonie nie powinien wylogowywać co chwilę

let cached: Uint8Array | null = null;

/**
 * Klucz podpisu sesji: SESSION_SECRET (min. 32 znaki), a gdy go brak – losowy klucz
 * wygenerowany raz i zapisany w bazie. Dzięki temu panel działa bez ręcznej konfiguracji
 * (także na podglądach Vercel), a klucz nie trafia do kodu.
 */
async function secret(): Promise<Uint8Array> {
  const env = process.env.SESSION_SECRET;
  if (env && env.length >= 32) return new TextEncoder().encode(env);
  if (cached) return cached;
  const fresh = randomBytes(48).toString("base64url");
  // createMany + skipDuplicates: przy dwóch równoczesnych logowaniach obie strony dostaną ten sam klucz.
  await prisma.appSetting.createMany({ data: [{ key: "session_secret", value: fresh }], skipDuplicates: true });
  const row = await prisma.appSetting.findUniqueOrThrow({ where: { key: "session_secret" } });
  cached = new TextEncoder().encode(row.value);
  return cached;
}

export interface Session {
  userId: string;
  name: string;
  role: Role;
}

export type LoginResult = "ok" | "no_user" | "bad_password";

/** Hasło z SEED_ADMIN_PASSWORD (Vercel) działa zawsze jako hasło właściciela – niezależnie od wpisanego adresu. */
function isMasterPassword(password: string) {
  const master = process.env.SEED_ADMIN_PASSWORD?.trim();
  if (!master || master.length < 8) return false;
  const a = Buffer.from(password);
  const b = Buffer.from(master);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function login(email: string, rawPassword: string): Promise<LoginResult> {
  const password = rawPassword.trim(); // spacje na brzegach ignorujemy (łatwo je wkleić); seed robi to samo
  const address = email.trim().toLowerCase();
  let user = await prisma.adminUser.findUnique({ where: { email: address } });
  const master = isMasterPassword(password);
  if (!user && master) {
    // Właściciel nie pamięta, pod jakim adresem jest konto: hasło z Vercel loguje na pierwsze konto właściciela.
    user = await prisma.adminUser.findFirst({ where: { role: "OWNER" }, orderBy: { createdAt: "asc" } });
    user ??= await prisma.adminUser.create({ data: { email: address || "admin@example.com", name: "Właściciel", role: "OWNER", passwordHash: await bcrypt.hash(password, 10) } });
  }
  if (!user) return "no_user";
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    if (!master || user.role !== "OWNER") return "bad_password";
    await prisma.adminUser.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  }
  const token = await new SignJWT({ name: user.name, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(await secret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE });
  return "ok";
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, await secret());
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
