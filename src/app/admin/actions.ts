"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { BookingStatus } from "@prisma/client";
import { login, logout, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { BookingError, createBooking, updateBooking } from "@/lib/bookings";
import { mailBookingChanged, mailBookingCreated } from "@/lib/emails";
import { markPaymentPaid } from "@/lib/payments";

export type ActionState = { error?: string; ok?: string };

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  // Brak konfiguracji środowiska (typowe na podglądzie Vercel, gdy zmienne są tylko dla Production)
  // pokazujemy wprost, zamiast cichego błędu serwera.
  const env = process.env.VERCEL_ENV === "preview" ? "Preview" : process.env.VERCEL_ENV === "production" ? "Production" : "Production i Preview";
  if (!process.env.DATABASE_URL) return { error: `Brak bazy danych (DATABASE_URL) dla środowiska ${env}. W Vercel: Settings → Environment Variables → zaznacz ${env} przy DATABASE_URL i zrób Redeploy.` };
  const secretLen = (process.env.SESSION_SECRET ?? "").length;
  if (!secretLen) return { error: `Brak zmiennej SESSION_SECRET dla środowiska ${env}. W Vercel: Settings → Environment Variables → zaznacz ${env} przy SESSION_SECRET i zrób Redeploy.` };
  if (secretLen < 32) return { error: `SESSION_SECRET dla środowiska ${env} ma ${secretLen} znaków, a musi mieć co najmniej 32. W Vercel wpisz dłuższą wartość (np. 40 losowych liter i cyfr) i zrób Redeploy.` };
  let ok: boolean;
  try {
    if ((await prisma.adminUser.count()) === 0) {
      return { error: `W tej bazie nie ma konta admina. W Vercel zaznacz ${env} przy SEED_ADMIN_EMAIL i SEED_ADMIN_PASSWORD i zrób Redeploy.` };
    }
    ok = await login(String(fd.get("email") ?? ""), String(fd.get("password") ?? ""));
  } catch (e) {
    console.error("Logowanie:", e);
    return { error: "Błąd połączenia z bazą danych. Spróbuj za chwilę." };
  }
  if (!ok) return { error: "Nieprawidłowy e-mail lub hasło." };
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

const STATUSES = ["OPTION", "CONFIRMED", "PAID", "CANCELLED", "EXPIRED"] as const;

export async function updateBookingAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireAdmin();
  const id = String(fd.get("id"));
  const status = fd.get("status") ? (String(fd.get("status")) as BookingStatus) : undefined;
  if (status && !STATUSES.includes(status as (typeof STATUSES)[number])) return { error: "Nieznany status" };
  try {
    const { changes } = await updateBooking(
      id,
      {
        status,
        yachtId: fd.get("yachtId") ? String(fd.get("yachtId")) : undefined,
        start: fd.get("start") ? String(fd.get("start")) : undefined,
        end: fd.get("end") ? String(fd.get("end")) : undefined,
        notes: fd.has("notes") ? String(fd.get("notes")) : undefined,
        recalcPrice: fd.get("recalc") === "on",
        extendOptionHours: fd.get("extend") ? Number(fd.get("extend")) : undefined,
      },
      s.name,
    );
    if (changes.length && fd.get("notify") === "on") {
      const b = await prisma.booking.findUniqueOrThrow({ where: { id }, include: { yacht: { include: { yachtType: true } }, customer: true } });
      await mailBookingChanged(b, changes);
    }
    revalidatePath("/admin", "layout");
    return { ok: changes.length ? `Zapisano: ${changes.join("; ")}` : "Bez zmian." };
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    throw e;
  }
}

export async function addPaymentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireAdmin();
  const amount = Math.round(Number(String(fd.get("amount")).replace(",", ".")) * 100);
  const kind = String(fd.get("kind")) as "ADVANCE" | "BALANCE" | "SECURITY";
  if (!amount || amount <= 0) return { error: "Podaj kwotę." };
  try {
    await markPaymentPaid(String(fd.get("id")), kind, amount, s.name);
  } catch (e) {
    return { error: e instanceof Error && e.message.includes("no_overlap") ? "Termin zajęty przez inną rezerwację – nie można potwierdzić." : "Nie udało się zapisać wpłaty." };
  }
  revalidatePath("/admin", "layout");
  return { ok: "Wpłata zapisana." };
}

const newSchema = z.object({
  kind: z.enum(["BOOKING", "BLOCK"]),
  yachtId: z.string().min(1),
  start: z.string().min(10),
  end: z.string().min(10),
  people: z.coerce.number().int().min(0).default(0),
  status: z.enum(["OPTION", "CONFIRMED"]).default("OPTION"),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  notes: z.string().optional(),
});

export async function createBookingAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireAdmin();
  const p = newSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "Uzupełnij jacht i termin." };
  const v = p.data;
  if (v.kind === "BOOKING" && (!v.email || !v.firstName || !v.lastName || !v.phone)) return { error: "Podaj dane klienta (imię, nazwisko, e-mail, telefon)." };
  let id: string;
  try {
    const b = await createBooking({
      kind: v.kind, yachtId: v.yachtId, start: v.start, end: v.end, people: v.people, status: v.status,
      customer: v.kind === "BOOKING" ? { email: v.email!, firstName: v.firstName!, lastName: v.lastName!, phone: v.phone! } : undefined,
      notes: v.notes, source: "panel", actor: s.name, skipRules: fd.get("skipRules") === "on" || v.kind === "BLOCK",
    });
    id = b.id;
    if (v.kind === "BOOKING" && fd.get("notify") === "on") await mailBookingCreated(b);
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    throw e;
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/rezerwacje/${id}`);
}

export async function updateCustomerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  await prisma.customer.update({
    where: { id: String(fd.get("id")) },
    data: {
      phone: String(fd.get("phone") ?? ""),
      licenseNumber: String(fd.get("licenseNumber") ?? ""),
      address: String(fd.get("address") ?? ""),
      notes: String(fd.get("notes") ?? ""),
      previousSeasons: Number(fd.get("previousSeasons") ?? 0) || 0,
      isSchoolStudent: fd.get("isSchoolStudent") === "on",
      marketingConsent: fd.get("marketingConsent") === "on",
    },
  });
  revalidatePath("/admin/klienci");
  return { ok: "Zapisano kartę klienta." };
}
