import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { ActionForm } from "@/components/admin/Forms";
import { createBookingAction } from "@/app/admin/actions";
import { addDays, isISODate } from "@/lib/domain/dates";

export const metadata: Metadata = { title: "Nowa rezerwacja" };

export default async function NewBooking({ searchParams }: { searchParams: Promise<{ jacht?: string; od?: string; do?: string }> }) {
  const sp = await searchParams;
  const yachts = await prisma.yacht.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const od = sp.od && isISODate(sp.od) ? sp.od : "";
  const doDate = od && sp.do && isISODate(sp.do) && sp.do > od ? sp.do : od ? addDays(od, 7) : "";
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-3 text-2xl font-bold">Nowa rezerwacja lub blokada</h1>
      <ActionForm action={createBookingAction} className="card grid gap-3 p-4 sm:grid-cols-2" submit="Zapisz">
        <div className="sm:col-span-2">
          <span className="label">Rodzaj</span>
          <div className="flex gap-4">
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="kind" value="BOOKING" defaultChecked className="size-5 accent-lake" /> Rezerwacja (np. telefoniczna)</label>
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="kind" value="BLOCK" className="size-5 accent-lake" /> Blokada serwisowa</label>
          </div>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="yachtId">Jacht</label>
          <select id="yachtId" name="yachtId" defaultValue={sp.jacht} className="field" required>
            {yachts.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="start">Przyjazd</label><input id="start" name="start" type="date" defaultValue={od} className="field" required /></div>
        <div><label className="label" htmlFor="end">Zwrot</label><input id="end" name="end" type="date" defaultValue={doDate} className="field" required /></div>
        <div><label className="label" htmlFor="firstName">Imię</label><input id="firstName" name="firstName" className="field" /></div>
        <div><label className="label" htmlFor="lastName">Nazwisko</label><input id="lastName" name="lastName" className="field" /></div>
        <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" className="field" /></div>
        <div><label className="label" htmlFor="phone">Telefon</label><input id="phone" name="phone" type="tel" className="field" /></div>
        <div><label className="label" htmlFor="people">Osób</label><input id="people" name="people" type="number" min={0} max={12} defaultValue={4} className="field" /></div>
        <div>
          <label className="label" htmlFor="status">Status</label>
          <select id="status" name="status" className="field"><option value="OPTION">wstępna (opcja 48 h, czeka na zaliczkę)</option><option value="CONFIRMED">potwierdzona</option></select>
        </div>
        <div className="sm:col-span-2"><label className="label" htmlFor="notes">Notatki</label><textarea id="notes" name="notes" rows={2} className="field" /></div>
        <div className="grid gap-2 text-sm sm:col-span-2">
          <label className="flex items-center gap-2"><input type="checkbox" name="skipRules" className="size-5 accent-lake" /> Pomiń reguły terminu (np. wyjątek w sezonie)</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="notify" defaultChecked className="size-5 accent-lake" /> Wyślij klientowi potwierdzenie</label>
        </div>
      </ActionForm>
    </div>
  );
}
