import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/StatusBadge";
import { ActionForm } from "@/components/admin/Forms";
import { addPaymentAction, updateBookingAction } from "@/app/admin/actions";
import { freeYachts } from "@/lib/bookings";
import { formatPL, toISO } from "@/lib/domain/dates";
import { pln, type Quote } from "@/lib/domain/pricing";

export const metadata: Metadata = { title: "Rezerwacja" };

export default async function BookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await prisma.booking.findUnique({
    where: { id },
    include: {
      yacht: { include: { yachtType: true } }, customer: true, payments: { orderBy: { createdAt: "asc" } },
      events: { orderBy: { at: "desc" } }, addons: { include: { addon: true } }, emails: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!b) notFound();
  const start = toISO(b.startDate);
  const end = toISO(b.endDate);
  const q = b.priceBreakdown as unknown as Quote | null;
  const paid = b.payments.filter((p) => p.status === "PAID" && p.kind !== "SECURITY").reduce((s, p) => s + p.amount, 0);
  const free = await freeYachts(start, end, { excludeBookingId: b.id });
  const allYachts = await prisma.yacht.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const freeIds = new Set(free.map((y) => y.id));

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="grid gap-4">
        <div className="card p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm text-muted">{b.number} · {b.source}</p>
              <h1 className="text-xl font-bold">{b.kind === "BLOCK" ? "Blokada serwisowa" : `${b.customer?.firstName} ${b.customer?.lastName}`}</h1>
            </div>
            <StatusBadge status={b.status} kind={b.kind} />
          </div>
          <p className="mt-3 font-semibold">{b.yacht.name}</p>
          <p>{formatPL(start)} → {formatPL(end)} · {q?.nights ?? ""} dób · {b.people} os.</p>
          {b.optionExpiresAt && <p className="mt-1 text-sm text-option">Opcja do {new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Warsaw" }).format(b.optionExpiresAt)}</p>}
          {b.customer && (
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`tel:${b.customer.phone}`} className="btn-dark">Zadzwoń {b.customer.phone}</a>
              <a href={`mailto:${b.customer.email}`} className="btn-ghost">E-mail</a>
              <Link href={`/admin/klienci/${b.customer.id}`} className="btn-ghost">Karta klienta</Link>
              <a href={`/api/umowa/${b.accessToken}`} className="btn-ghost">Umowa PDF</a>
            </div>
          )}
        </div>

        <div className="card p-4">
          <h2 className="font-bold">Zmień rezerwację</h2>
          <ActionForm action={updateBookingAction} className="mt-3 grid gap-3 sm:grid-cols-2" submit="Zapisz zmiany">
            <input type="hidden" name="id" value={b.id} />
            <div>
              <label className="label" htmlFor="status">Status</label>
              <select id="status" name="status" defaultValue={b.status} className="field">
                <option value="OPTION">wstępna (czeka na zaliczkę)</option>
                <option value="CONFIRMED">potwierdzona</option>
                <option value="PAID">opłacona</option>
                <option value="CANCELLED">anulowana</option>
                {b.status === "EXPIRED" && <option value="EXPIRED">wygasła</option>}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="yachtId">Jacht</label>
              <select id="yachtId" name="yachtId" defaultValue={b.yachtId} className="field">
                {allYachts.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}{y.id === b.yachtId ? "" : freeIds.has(y.id) ? " – wolny" : " – zajęty"}</option>
                ))}
              </select>
            </div>
            <div><label className="label" htmlFor="start">Przyjazd</label><input id="start" name="start" type="date" defaultValue={start} className="field" /></div>
            <div><label className="label" htmlFor="end">Zwrot</label><input id="end" name="end" type="date" defaultValue={end} className="field" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="notes">Notatki</label><textarea id="notes" name="notes" rows={2} defaultValue={b.notes} className="field" /></div>
            {b.kind === "BOOKING" && (
              <div className="grid gap-2 text-sm sm:col-span-2">
                <label className="flex items-center gap-2"><input type="checkbox" name="recalc" className="size-5 accent-lake" /> Przelicz cenę wg cennika</label>
                {b.status === "OPTION" && <label className="flex items-center gap-2"><input type="checkbox" name="extend" value="48" className="size-5 accent-lake" /> Przedłuż opcję o 48 h</label>}
                <label className="flex items-center gap-2"><input type="checkbox" name="notify" defaultChecked className="size-5 accent-lake" /> Wyślij klientowi mail o zmianie</label>
              </div>
            )}
          </ActionForm>
        </div>

        <div className="card p-4">
          <h2 className="font-bold">Historia zmian</h2>
          <ul className="mt-2 grid gap-2 text-sm">
            {b.events.map((e) => (
              <li key={e.id}><span className="text-muted">{new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Warsaw" }).format(e.at)} · {e.actor}:</span> {e.message}</li>
            ))}
          </ul>
        </div>
      </div>

      {b.kind === "BOOKING" && (
        <div className="grid h-fit gap-4">
          <div className="card p-4">
            <h2 className="font-bold">Cena i płatności</h2>
            <ul className="mt-2 grid gap-1.5 text-sm">
              {q?.lines.map((l, i) => <li key={i} className="flex justify-between gap-2"><span className="text-muted">{l.label}</span><span className="whitespace-nowrap">{l.kind === "info" ? "—" : pln(l.amount)}</span></li>)}
              <li className="flex justify-between border-t border-line pt-1.5 font-bold"><span>Razem</span><span>{pln(b.totalPrice)}</span></li>
              <li className="flex justify-between"><span>Wpłacono</span><span>{pln(paid)}</span></li>
              <li className="flex justify-between"><span>Pozostało</span><span>{pln(Math.max(0, b.totalPrice - paid))}</span></li>
              {q && <li className="flex justify-between text-muted"><span>Zaliczka (placeholder)</span><span>{pln(q.advance)}</span></li>}
            </ul>
            {b.payments.length > 0 && (
              <ul className="mt-3 grid gap-1 border-t border-line pt-2 text-sm">
                {b.payments.map((p) => <li key={p.id} className="flex justify-between"><span>{p.kind === "ADVANCE" ? "Zaliczka" : p.kind === "BALANCE" ? "Dopłata" : "Kaucja"} · {p.provider}</span><span>{pln(p.amount)}</span></li>)}
              </ul>
            )}
            <ActionForm action={addPaymentAction} className="mt-3 grid gap-2 border-t border-line pt-3" submit="Zaksięguj wpłatę">
              <input type="hidden" name="id" value={b.id} />
              <div className="grid grid-cols-2 gap-2">
                <select name="kind" className="field" aria-label="Rodzaj wpłaty" defaultValue={paid === 0 ? "ADVANCE" : "BALANCE"}>
                  <option value="ADVANCE">Zaliczka</option>
                  <option value="BALANCE">Dopłata</option>
                  <option value="SECURITY">Kaucja</option>
                </select>
                <input name="amount" inputMode="decimal" placeholder="kwota zł" className="field" aria-label="Kwota" defaultValue={paid === 0 && q ? q.advance / 100 : undefined} />
              </div>
            </ActionForm>
          </div>
          {b.addons.length > 0 && (
            <div className="card p-4 text-sm">
              <h2 className="font-bold">Dodatki</h2>
              <ul className="mt-2">{b.addons.map((a) => <li key={a.addonId}>{a.addon.name}{a.total ? ` – ${pln(a.total)}` : " – do ustalenia"}</li>)}</ul>
            </div>
          )}
          <div className="card p-4 text-sm">
            <h2 className="font-bold">Wysłane maile</h2>
            <ul className="mt-2 grid gap-1">
              {b.emails.map((m) => <li key={m.id}><Link className="text-lake underline" href={`/admin/poczta/${m.id}`}>{m.subject}</Link> <span className="text-muted">({m.status})</span></li>)}
              {!b.emails.length && <li className="text-muted">Brak</li>}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
