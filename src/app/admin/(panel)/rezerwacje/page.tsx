import type { Metadata } from "next";
import Link from "next/link";
import type { BookingStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { BookingRow, Empty, Section } from "@/components/admin/BookingRow";

export const metadata: Metadata = { title: "Rezerwacje" };

const FILTERS: { key: string; label: string; where: Prisma.BookingWhereInput }[] = [
  { key: "aktywne", label: "Aktywne", where: { status: { in: ["OPTION", "CONFIRMED", "PAID"] } } },
  { key: "opcje", label: "Niepotwierdzone", where: { status: "OPTION" as BookingStatus } },
  { key: "potwierdzone", label: "Potwierdzone", where: { status: { in: ["CONFIRMED", "PAID"] } } },
  { key: "archiwum", label: "Anulowane / wygasłe", where: { status: { in: ["CANCELLED", "EXPIRED"] } } },
];

export default async function Bookings({ searchParams }: { searchParams: Promise<{ f?: string; q?: string }> }) {
  const sp = await searchParams;
  const f = FILTERS.find((x) => x.key === sp.f) ?? FILTERS[0];
  const q = sp.q?.trim();
  const list = await prisma.booking.findMany({
    where: {
      ...f.where,
      ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { customer: { OR: [{ lastName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } }] } : {}),
    },
    include: { yacht: true, customer: true },
    orderBy: { startDate: "asc" },
    take: 200,
  });
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Rezerwacje</h1>
        <Link href="/admin/rezerwacje/nowa" className="btn-primary">+ Nowa</Link>
      </div>
      <form className="flex gap-2">
        <input type="hidden" name="f" value={f.key} />
        <input name="q" defaultValue={q} placeholder="Nazwisko, telefon, e-mail lub numer" className="field" aria-label="Szukaj" />
        <button className="btn-dark">Szukaj</button>
      </form>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((x) => (
          <Link key={x.key} href={`/admin/rezerwacje?f=${x.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`badge min-h-9 whitespace-nowrap px-3 ${x.key === f.key ? "bg-navy text-white" : "bg-white text-navy"}`}>{x.label}</Link>
        ))}
      </div>
      <Section title={f.label} count={list.length}>
        {list.length ? list.map((b) => <BookingRow key={b.id} b={b} />) : <Empty text="Brak rezerwacji." />}
      </Section>
    </div>
  );
}
