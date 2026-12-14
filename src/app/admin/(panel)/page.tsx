import Link from "next/link";
import { prisma } from "@/lib/db";
import { expireOptions } from "@/lib/bookings";
import { BookingRow, Empty, Section } from "@/components/admin/BookingRow";
import { addDays, formatPL, nowMs, todayISO } from "@/lib/domain/dates";
import { dbDate, getSettings } from "@/lib/season";
import { pln } from "@/lib/domain/pricing";
import { formatDue, hoursLeftLabel } from "@/lib/domain/booking-money";

export default async function Today() {
  await expireOptions();
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const inc = { yacht: true, customer: true } as const;
  const live = { in: ["OPTION", "CONFIRMED", "PAID"] as ("OPTION" | "CONFIRMED" | "PAID")[] };
  const [pickups, returns, expiring, recent] = await Promise.all([
    prisma.booking.findMany({ where: { kind: "BOOKING", status: live, startDate: { gte: dbDate(today), lte: dbDate(addDays(today, 2)) } }, include: inc, orderBy: { startDate: "asc" } }),
    prisma.booking.findMany({ where: { kind: "BOOKING", status: live, endDate: { gte: dbDate(today), lte: dbDate(addDays(today, 2)) } }, include: inc, orderBy: { endDate: "asc" } }),
    prisma.booking.findMany({ where: { status: "OPTION" }, include: inc, orderBy: { optionExpiresAt: "asc" }, take: 10 }),
    prisma.booking.findMany({ where: { kind: "BOOKING" }, include: inc, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const dayLabel = (d: Date) => { const s = d.toISOString().slice(0, 10); return s === today ? "dziś" : s === tomorrow ? "jutro" : "pojutrze"; };
  const now = nowMs();
  const { raw } = await getSettings();
  // Termin zaliczki = koniec opcji (założenie robocze, zob. src/lib/domain/booking-money.ts).
  const left = (b: (typeof expiring)[number]) => {
    if (!b.optionExpiresAt) return "";
    const adv = (b.priceBreakdown as { advance?: number } | null)?.advance;
    const h = Math.floor((b.optionExpiresAt.getTime() - now) / 3600_000);
    return `${adv ? `zaliczka ${pln(adv)} ` : ""}do ${formatDue(b.optionExpiresAt)} (${hoursLeftLabel(h)})`;
  };

  return (
    <div className="grid gap-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold">Plan dnia</h1>
          <p className="text-sm text-muted">{formatPL(today)}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/jachty" className="btn-ghost">Stan jachtów</Link>
          <Link href="/admin/rezerwacje/nowa" className="btn-primary">+ Nowa</Link>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Odbiory (3 dni)" count={pickups.length}>
          {pickups.length ? pickups.map((b) => <BookingRow key={b.id} b={b} hint={`${dayLabel(b.startDate)} 17–21`} />) : <Empty text="Brak odbiorów." />}
        </Section>
        <Section title="Zwroty (3 dni)" count={returns.length}>
          {returns.length ? returns.map((b) => <BookingRow key={b.id} b={b} hint={`${dayLabel(b.endDate)} 8–11`} />) : <Empty text="Brak zwrotów." />}
        </Section>
        <Section title={`Czekają na zaliczkę (opcja ${raw.optionHoldHours} h)`} count={expiring.length}>
          {expiring.length ? expiring.map((b) => <BookingRow key={b.id} b={b} hint={left(b)} />) : <Empty text="Brak rezerwacji czekających na zaliczkę." />}
        </Section>
        <Section title="Ostatnie rezerwacje" action={<Link href="/admin/rezerwacje" className="text-sm text-lake">wszystkie</Link>}>
          {recent.length ? recent.map((b) => <BookingRow key={b.id} b={b} />) : <Empty text="Jeszcze brak rezerwacji." />}
        </Section>
      </div>
    </div>
  );
}
