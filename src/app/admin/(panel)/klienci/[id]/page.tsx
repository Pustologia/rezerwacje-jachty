import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { BookingRow, Empty, Section } from "@/components/admin/BookingRow";
import { ActionForm } from "@/components/admin/Forms";
import { updateCustomerAction } from "@/app/admin/actions";
import { customerSeasons } from "@/lib/bookings";
import { todayISO } from "@/lib/domain/dates";
import { pln } from "@/lib/domain/pricing";

export const metadata: Metadata = { title: "Karta klienta" };

export default async function CustomerCard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await prisma.customer.findUnique({ where: { id }, include: { bookings: { include: { yacht: true, customer: true }, orderBy: { startDate: "desc" } } } });
  if (!c) notFound();
  const { seasons } = await customerSeasons(c.id, todayISO());
  const spent = c.bookings.filter((b) => b.status === "CONFIRMED" || b.status === "PAID").reduce((s, b) => s + b.totalPrice, 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <div className="card p-4">
        <h1 className="text-xl font-bold">{c.firstName} {c.lastName}</h1>
        <p className="text-sm text-muted">{c.email} · klient od {c.createdAt.toISOString().slice(0, 10)}</p>
        <div className="mt-3 flex gap-2"><a href={`tel:${c.phone}`} className="btn-dark">Zadzwoń</a><a href={`mailto:${c.email}`} className="btn-ghost">E-mail</a></div>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-sand p-2"><dt className="text-xs text-muted">Rezerwacje</dt><dd className="text-lg font-bold">{c.bookings.length}</dd></div>
          <div className="rounded-lg bg-sand p-2"><dt className="text-xs text-muted">Sezony</dt><dd className="text-lg font-bold">{seasons}</dd></div>
          <div className="rounded-lg bg-sand p-2"><dt className="text-xs text-muted">Wartość</dt><dd className="text-lg font-bold">{pln(spent)}</dd></div>
        </dl>
        <ActionForm action={updateCustomerAction} className="mt-4 grid gap-3" submit="Zapisz kartę">
          <input type="hidden" name="id" value={c.id} />
          <div><label className="label" htmlFor="phone">Telefon</label><input id="phone" name="phone" defaultValue={c.phone} className="field" /></div>
          <div><label className="label" htmlFor="licenseNumber">Nr patentu</label><input id="licenseNumber" name="licenseNumber" defaultValue={c.licenseNumber} className="field" /></div>
          <div><label className="label" htmlFor="address">Adres</label><input id="address" name="address" defaultValue={c.address} className="field" /></div>
          <div><label className="label" htmlFor="previousSeasons">Sezony przed systemem (do rabatu stałego klienta)</label><input id="previousSeasons" name="previousSeasons" type="number" min={0} defaultValue={c.previousSeasons} className="field" /></div>
          <div><label className="label" htmlFor="notes">Notatki</label><textarea id="notes" name="notes" rows={3} defaultValue={c.notes} className="field" /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isSchoolStudent" defaultChecked={c.isSchoolStudent} className="size-5 accent-lake" /> Kursant szkoły (rabat do 15%)</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="marketingConsent" defaultChecked={c.marketingConsent} className="size-5 accent-lake" /> Zgoda marketingowa</label>
        </ActionForm>
      </div>
      <Section title="Historia rejsów" count={c.bookings.length}>
        {c.bookings.length ? c.bookings.map((b) => <BookingRow key={b.id} b={b} />) : <Empty text="Brak." />}
      </Section>
    </div>
  );
}
