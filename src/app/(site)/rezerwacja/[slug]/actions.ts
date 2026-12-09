"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { BookingError, createBooking } from "@/lib/bookings";
import { mailAdminNewBooking, mailBookingCreated } from "@/lib/emails";

const schema = z.object({
  yachtTypeId: z.string().min(1),
  start: z.string(),
  end: z.string(),
  people: z.coerce.number().int().min(1).max(12),
  firstName: z.string().trim().min(1, "Podaj imię"),
  lastName: z.string().trim().min(1, "Podaj nazwisko"),
  email: z.string().trim().email("Podaj poprawny e-mail"),
  phone: z.string().trim().min(7, "Podaj numer telefonu"),
  licenseNumber: z.string().trim().optional(),
  address: z.string().trim().optional(),
  notes: z.string().trim().max(2000).optional(),
  terms: z.literal("on", { message: "Zaakceptuj warunki umowy i regulamin" }),
  marketing: z.string().optional(),
});

export type FormState = { error?: string; fieldErrors?: Record<string, string> };

export async function submitBooking(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Uzupełnij zaznaczone pola.", fieldErrors };
  }
  const v = parsed.data;
  let token: string;
  try {
    const b = await createBooking({
      yachtTypeId: v.yachtTypeId,
      start: v.start,
      end: v.end,
      people: v.people,
      customer: {
        email: v.email, firstName: v.firstName, lastName: v.lastName, phone: v.phone,
        licenseNumber: v.licenseNumber, address: v.address, marketingConsent: v.marketing === "on",
      },
      addons: fd.getAll("addon").map((id) => ({ addonId: String(id) })),
      notes: v.notes,
      source: "online",
      actor: "klient",
    });
    token = b.accessToken;
    await Promise.all([mailBookingCreated(b), mailAdminNewBooking(b)]);
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    console.error(e);
    return { error: "Coś poszło nie tak. Spróbuj ponownie albo zadzwoń do nas." };
  }
  redirect(`/moja-rezerwacja/${token}?nowa=1`);
}
