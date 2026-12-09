import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { bookingByToken } from "@/lib/bookings";
import { COMPANY } from "@/lib/company";
import { formatPL, toISO } from "@/lib/domain/dates";
import { pln, type Quote } from "@/lib/domain/pricing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Moja rezerwacja", robots: { index: false } };

export default async function MyBooking({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ nowa?: string }> }) {
  const { token } = await params;
  const { nowa } = await searchParams;
  const b = await bookingByToken(token);
  if (!b || b.kind !== "BOOKING") notFound();
  const q = b.priceBreakdown as unknown as Quote | null;
  const paid = b.payments.filter((p) => p.status === "PAID" && p.kind !== "SECURITY").reduce((s, p) => s + p.amount, 0);
  const expires = b.optionExpiresAt && new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Warsaw" }).format(b.optionExpiresAt);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {nowa && (
        <div className="mb-6 rounded-xl bg-lake p-5 text-white">
          <p className="font-display text-xl font-bold">Dziękujemy! Termin jest Twój do {expires}.</p>
          <p className="mt-1 text-white/85">Potwierdzenie wysłaliśmy na {b.customer?.email}. Zapisz ten link, to Twoja strona rezerwacji.</p>
        </div>
      )}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Rezerwacja {b.number}</h1>
        <StatusBadge status={b.status} />
      </div>
      <div className="card mt-4 p-4">
        <p className="font-display text-lg font-bold">{b.yacht.yachtType.model} <span className="font-normal text-muted">({b.yacht.yachtType.yearLabel})</span></p>
        <p className="mt-1">{formatPL(toISO(b.startDate))}, odbiór {COMPANY.pickupHours}</p>
        <p>{formatPL(toISO(b.endDate))}, zwrot {COMPANY.returnHours}</p>
        <p className="mt-1 text-sm text-muted">{COMPANY.port} · {b.people} os.</p>
      </div>

      <div className="card mt-4 p-4">
        <h2 className="font-bold">Płatności</h2>
        <ul className="mt-3 grid gap-2 text-sm">
          {q?.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-3"><span className="text-muted">{l.label}</span><span>{l.kind === "info" ? "—" : pln(l.amount)}</span></li>
          ))}
          <li className="flex justify-between border-t border-line pt-2 font-bold"><span>Razem</span><span>{pln(b.totalPrice)}</span></li>
          <li className="flex justify-between"><span className="text-muted">Wpłacono</span><span>{pln(paid)}</span></li>
        </ul>
        {b.status === "OPTION" && q && (
          <div className="mt-4 rounded-lg bg-sand p-4 text-sm">
            <p className="font-semibold">Wpłać zaliczkę {pln(q.advance)} do {expires}</p>
            <p className="mt-1">Przelew na konto: {COMPANY.bankAccount}, tytuł: <b>{b.number}</b></p>
            <button className="btn-primary mt-3 w-full" disabled title="Płatność online po podłączeniu bramki">Zapłać online (wkrótce: BLIK, karta)</button>
          </div>
        )}
        <p className="mt-3 text-xs text-muted">Kaucja zwrotna {pln(b.yacht.yachtType.depositAmount)} przy odbiorze jachtu. [ZASADY ZALICZKI, DOPŁATY I REZYGNACJI – do uzupełnienia]</p>
      </div>

      <a href={`/api/umowa/${token}`} className="btn-ghost mt-4 w-full">Pobierz umowę (PDF)</a>
      <p className="mt-6 text-center text-sm text-muted">Pytania? Zadzwoń: {COMPANY.phone}</p>
    </div>
  );
}
