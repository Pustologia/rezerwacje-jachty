import { prisma } from "@/lib/db";
import { expireOptions } from "@/lib/bookings";
import { mailDailySummary } from "@/lib/emails";
import { addDays, formatPL, toISO, todayISO } from "@/lib/domain/dates";
import { dbDate } from "@/lib/season";

/**
 * Uruchamiane z harmonogramu (np. Vercel Cron / systemowy cron co godzinę):
 *  - wygasza opcje bez wpłaty (termin wraca do puli),
 *  - z parametrem ?podsumowanie=1 wysyła rano plan dnia do biura.
 * Wymaga nagłówka Authorization: Bearer $CRON_SECRET.
 */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Brak dostępu", { status: 401 });
  }
  const expired = await expireOptions();
  const url = new URL(req.url);
  if (url.searchParams.get("podsumowanie")) {
    const today = todayISO();
    const tomorrow = addDays(today, 1);
    const inc = { yacht: true, customer: true } as const;
    const [pickups, returns, expiring] = await Promise.all([
      prisma.booking.findMany({ where: { kind: "BOOKING", status: { in: ["CONFIRMED", "PAID", "OPTION"] }, startDate: { in: [dbDate(today), dbDate(tomorrow)] } }, include: inc }),
      prisma.booking.findMany({ where: { kind: "BOOKING", status: { in: ["CONFIRMED", "PAID"] }, endDate: { in: [dbDate(today), dbDate(tomorrow)] } }, include: inc }),
      prisma.booking.findMany({ where: { status: "OPTION", optionExpiresAt: { lt: new Date(Date.now() + 24 * 3600_000) } }, include: inc }),
    ]);
    const li = (b: (typeof pickups)[number]) => `<li>${toISO(b.startDate) === today || toISO(b.endDate) === today ? "dziś" : "jutro"}: ${b.yacht.name} – ${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? ""} (${b.number})</li>`;
    await mailDailySummary(
      `<p>${formatPL(today)}</p><h3>Odbiory</h3><ul>${pickups.map(li).join("") || "<li>brak</li>"}</ul><h3>Zwroty</h3><ul>${returns.map(li).join("") || "<li>brak</li>"}</ul><h3>Opcje wygasające w 24 h</h3><ul>${expiring.map(li).join("") || "<li>brak</li>"}</ul>`,
    );
  }
  return Response.json({ expired });
}
