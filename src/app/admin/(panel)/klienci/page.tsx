import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Empty, Section } from "@/components/admin/BookingRow";

export const metadata: Metadata = { title: "Klienci" };

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q?.trim();
  const list = await prisma.customer.findMany({
    where: q ? { OR: [{ lastName: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {},
    include: { _count: { select: { bookings: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <div className="grid gap-3">
      <h1 className="text-2xl font-bold">Klienci</h1>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Nazwisko, e-mail lub telefon" className="field" aria-label="Szukaj klienta" />
        <button className="btn-dark">Szukaj</button>
      </form>
      <Section title="Lista" count={list.length}>
        {list.length ? list.map((c) => (
          <Link key={c.id} href={`/admin/klienci/${c.id}`} className="flex min-h-14 items-center justify-between border-b border-line px-3 py-2 last:border-0 hover:bg-sand">
            <div><p className="font-semibold">{c.firstName} {c.lastName}</p><p className="text-sm text-muted">{c.phone} · {c.email}</p></div>
            <span className="text-sm text-muted">{c._count.bookings} rez.</span>
          </Link>
        )) : <Empty text="Brak klientów." />}
      </Section>
    </div>
  );
}
