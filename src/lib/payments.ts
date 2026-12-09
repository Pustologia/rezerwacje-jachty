/**
 * Warstwa płatności przygotowana pod bramkę (Przelewy24 / PayU / Stripe).
 * Dziś działa tylko "manual": klient dostaje dane do przelewu, a wpłatę
 * zaznacza się w panelu. Nowa bramka = nowa implementacja PaymentProvider
 * + endpoint /api/platnosci/[provider]/webhook, który woła markPaymentPaid().
 */
import type { PaymentKind } from "@prisma/client";
import { prisma } from "./db";
import { lockBookings } from "./bookings";

export interface PaymentProvider {
  id: string;
  /** Zwraca adres, na który przekierować klienta (albo null dla przelewu tradycyjnego). */
  start(p: { paymentId: string; amount: number; description: string; email: string; returnUrl: string }): Promise<{ redirectUrl: string | null }>;
}

export const manualTransfer: PaymentProvider = {
  id: "manual",
  async start() {
    return { redirectUrl: null };
  },
};

// TODO(bramka): export const przelewy24: PaymentProvider = { id: "p24", start: ... } – po założeniu konta firmowego.

export function activeProvider(): PaymentProvider {
  switch (process.env.PAYMENT_PROVIDER) {
    default:
      return manualTransfer;
  }
}

/** Zaksięgowanie wpłaty: zaliczka → rezerwacja potwierdzona, całość → opłacona. */
export async function markPaymentPaid(bookingId: string, kind: PaymentKind, amount: number, actor: string, provider = "manual") {
  return prisma.$transaction(async (tx) => {
    await lockBookings(tx);
    const b = await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { payments: true } });
    await tx.payment.create({ data: { bookingId, kind, amount, status: "PAID", provider, paidAt: new Date() } });
    const paid = b.payments.filter((p) => p.status === "PAID" && p.kind !== "SECURITY").reduce((s, p) => s + p.amount, 0) + (kind === "SECURITY" ? 0 : amount);
    const status = paid >= b.totalPrice ? "PAID" : b.status === "OPTION" || b.status === "EXPIRED" ? "CONFIRMED" : b.status;
    const label = kind === "ADVANCE" ? "zaliczka" : kind === "BALANCE" ? "dopłata" : "kaucja";
    await tx.booking.update({
      where: { id: bookingId },
      data: {
        status,
        optionExpiresAt: null,
        events: { create: { actor, type: "payment", message: `Wpłata (${label}): ${(amount / 100).toFixed(2)} zł` } },
      },
    });
    return { status, paid };
  });
}
