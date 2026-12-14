import type { Metadata } from "next";
import Link from "next/link";
import type { BookingStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ACTIVE, expireOptions } from "@/lib/bookings";
import { dbDate, getSettings } from "@/lib/season";
import { addDays, diffDays, formatShort, isISODate, nowMs, toISO, todayISO, weekday, type ISODate } from "@/lib/domain/dates";
import { seasonWeeks } from "@/lib/domain/rules";
import { pln } from "@/lib/domain/pricing";
import { formatDue, hoursLeftLabel, nextPayment } from "@/lib/domain/booking-money";

export const metadata: Metadata = { title: "Stan jachtów" };

type State = "wolny" | "wstepny" | "potwierdzony" | "blokada";
const STATE_LABEL: Record<State, string> = { wolny: "wolny", wstepny: "wstępnie zarezerwowany", potwierdzony: "potwierdzony", blokada: "blokada" };
const STATE_STYLE: Record<State, string> = {
  wolny: "bg-white text-lake ring-1 ring-lake",
  wstepny: "bg-option-50 text-option",
  potwierdzony: "bg-lake text-white",
  blokada: "bg-gray-200 text-gray-700",
};
const FILTERS: { id: "" | State; label: string }[] = [
  { id: "", label: "Wszystkie" },
  { id: "wolny", label: "Wolne" },
  { id: "wstepny", label: "Wstępne" },
  { id: "potwierdzony", label: "Potwierdzone" },
];

const stateOf = (kind: string, status: BookingStatus): State =>
  kind === "BLOCK" ? "blokada" : status === "OPTION" ? "wstepny" : "potwierdzony";

/**
 * Stan floty w wybranym terminie: każdy jacht wolny / wstępnie zarezerwowany (z terminem zaliczki) /
 * potwierdzony. Zaprojektowane pod telefon: jedna kolumna kart, liczniki na górze.
 */
export default async function FleetState({ searchParams }: { searchParams: Promise<{ od?: string; do?: string; stan?: string }> }) {
  const sp = await searchParams;
  await expireOptions();
  const today = todayISO();
  const now = nowMs();
  const { rules, raw } = await getSettings();
  const weeks = seasonWeeks(rules);

  // Domyślnie: bieżący tydzień sobota–sobota, a przed sezonem – pierwszy tydzień sezonu.
  let od: ISODate;
  let to: ISODate;
  if (sp.od && isISODate(sp.od)) {
    od = sp.od;
    to = sp.do && isISODate(sp.do) && sp.do > od ? sp.do : addDays(od, 7);
  } else if (today < rules.weeklyStart) {
    od = rules.weeklyStart;
    to = addDays(od, 7);
  } else {
    od = addDays(today, -((weekday(today) + 1) % 7));
    to = addDays(od, 7);
  }
  const filter = (FILTERS.find((f) => f.id === sp.stan)?.id ?? "") as "" | State;

  const yachts = await prisma.yacht.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    include: {
      yachtType: true,
      bookings: {
        where: { status: { in: ACTIVE }, startDate: { lt: dbDate(to) }, endDate: { gt: dbDate(od) } },
        include: { customer: true, payments: { where: { status: "PAID", kind: { in: ["ADVANCE", "BALANCE"] } } } },
        orderBy: { startDate: "asc" },
      },
    },
  });

  const rows = yachts.map((y) => {
    const items = y.bookings.map((b) => {
      const advance = (b.priceBreakdown as { advance?: number } | null)?.advance ?? 0;
      const paid = b.payments.reduce((s, p) => s + p.amount, 0);
      const next = b.kind === "BOOKING"
        ? nextPayment({ status: b.status, totalPrice: b.totalPrice, advance, paid, optionExpiresAt: b.optionExpiresAt, startDate: toISO(b.startDate) }, now, today, raw.balanceDueDays)
        : ({ kind: "none" } as const);
      return { b, state: stateOf(b.kind, b.status), next, paid };
    });
    // Wolne noce w wybranym terminie (np. gdy rezerwacja zajmuje tylko część tygodnia).
    const busy = new Set<ISODate>();
    for (const { b } of items) for (let d = toISO(b.startDate); d < toISO(b.endDate); d = addDays(d, 1)) busy.add(d);
    const freeNights = Array.from({ length: diffDays(od, to) }, (_, i) => addDays(od, i)).filter((d) => !busy.has(d));
    // Stan jachtu = stan rezerwacji, która zajmuje najwięcej nocy w terminie.
    const main = items.slice().sort((a, b) => overlap(b.b, od, to) - overlap(a.b, od, to))[0];
    const state: State = main ? main.state : "wolny";
    return { y, items, state, freeNights };
  });

  const types = [...new Map(yachts.map((y) => [y.yachtTypeId, y.yachtType])).values()];
  const count = (rs: typeof rows, s: State) => rs.filter((r) => r.state === s).length;
  const href = (p: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ od, do: to, stan: filter || undefined, ...p }).filter(([, v]) => v) as [string, string][]);
    return `/admin/jachty?${q}`;
  };
  const awaiting = rows.flatMap((r) => r.items.filter((i) => i.next.kind === "advance").map((i) => ({ ...i, y: r.y })))
    .sort((a, b) => (a.b.optionExpiresAt?.getTime() ?? 0) - (b.b.optionExpiresAt?.getTime() ?? 0));

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-bold">Stan jachtów</h1>
        <p className="text-sm text-muted">{formatShort(od)} – {formatShort(to)} · {diffDays(od, to)} {diffDays(od, to) === 1 ? "noc" : "nocy"}</p>
      </div>

      {/* Wybór terminu: dziś, tygodnie sezonu, własny zakres */}
      <div className="grid gap-2">
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
          <Chip href={href({ od: today, do: addDays(today, 1) })} active={od === today && to === addDays(today, 1)}>Dziś</Chip>
          {weeks.map((w) => (
            <Chip key={w.start} href={href({ od: w.start, do: w.end })} active={od === w.start && to === w.end}>{formatShort(w.start)}</Chip>
          ))}
        </div>
        <form action="/admin/jachty" className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <label className="grid min-w-0 text-xs text-muted">od<input type="date" name="od" defaultValue={od} className="field min-h-10 min-w-0 px-2 py-1 text-sm" /></label>
          <label className="grid min-w-0 text-xs text-muted">do<input type="date" name="do" defaultValue={to} className="field min-h-10 min-w-0 px-2 py-1 text-sm" /></label>
          {filter && <input type="hidden" name="stan" value={filter} />}
          <button className="btn-ghost min-h-10">Pokaż</button>
        </form>
      </div>

      {/* Liczniki: cała flota i każdy typ */}
      <div className="grid grid-cols-3 gap-2">
        {(["wolny", "wstepny", "potwierdzony"] as State[]).map((s) => (
          <Link key={s} href={href({ stan: filter === s ? undefined : s })} className={`card p-3 ${filter === s ? "ring-2 ring-lake" : ""}`}>
            <span className={`block font-display text-3xl font-bold ${s === "wolny" ? "text-lake" : s === "wstepny" ? "text-option" : "text-navy"}`}>{count(rows, s)}</span>
            <span className="text-xs text-muted">{s === "wolny" ? "wolne" : s === "wstepny" ? "wstępne" : "potwierdzone"}</span>
          </Link>
        ))}
      </div>
      <div className="card divide-y divide-line text-sm">
        {types.map((t) => {
          const rs = rows.filter((r) => r.y.yachtTypeId === t.id);
          return (
            <div key={t.id} className="flex items-center justify-between gap-2 px-3 py-2">
              <span className="font-semibold">{t.shortName || t.model}</span>
              <span className="text-right text-muted">
                <b className="text-lake">{count(rs, "wolny")}</b> wolne · <b className="text-option">{count(rs, "wstepny")}</b> wstępne · <b className="text-navy">{count(rs, "potwierdzony")}</b> potw. <span className="text-xs">/ {rs.length}</span>
              </span>
            </div>
          );
        })}
      </div>

      {awaiting.length > 0 && !filter && (
        <section className="card overflow-hidden border-option/40">
          <h2 className="border-b border-line bg-option-50 px-3 py-2.5 font-bold text-option">Czekają na zaliczkę <span className="font-normal">{awaiting.length}</span></h2>
          {awaiting.map(({ b, y, next }) => next.kind === "advance" && (
            <Link key={b.id} href={`/admin/rezerwacje/${b.id}`} className="flex items-center gap-3 border-b border-line px-3 py-2 last:border-0 hover:bg-sand">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{y.name} · {b.customer?.lastName ?? b.number}</p>
                <p className="text-sm">{pln(next.amount)} do <b>{formatDue(next.due)}</b></p>
              </div>
              <span className={`text-sm font-semibold whitespace-nowrap ${next.hoursLeft < 24 ? "text-option" : "text-muted"}`}>{hoursLeftLabel(next.hoursLeft)}</span>
            </Link>
          ))}
        </section>
      )}

      <div className="-mx-3 flex gap-2 overflow-x-auto px-3">
        {FILTERS.map((f) => <Chip key={f.id} href={href({ stan: f.id || undefined })} active={filter === f.id}>{f.label}</Chip>)}
      </div>

      {types.map((t) => {
        const rs = rows.filter((r) => r.y.yachtTypeId === t.id && (!filter || r.state === filter));
        if (!rs.length) return null;
        return (
          <section key={t.id} className="grid gap-2">
            <h2 className="font-bold">{t.shortName || t.model} <span className="font-normal text-muted">· {rs.length}</span></h2>
            {rs.map(({ y, items, state, freeNights }) => (
              <article key={y.id} className="card p-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold">{y.name}</h3>
                  <span className={`badge ${STATE_STYLE[state]}`}>{STATE_LABEL[state]}</span>
                </div>
                {items.map(({ b, next, paid }) => (
                  <Link key={b.id} href={`/admin/rezerwacje/${b.id}`} className="mt-2 block rounded-lg bg-sand/60 p-2 text-sm hover:bg-sand">
                    <span className="font-semibold">{b.kind === "BLOCK" ? `Blokada${b.notes ? `: ${b.notes}` : ""}` : `${b.customer?.firstName ?? ""} ${b.customer?.lastName ?? b.number}`}</span>
                    <span className="text-muted"> · {formatShort(toISO(b.startDate))}–{formatShort(toISO(b.endDate))}{b.people ? ` · ${b.people} os.` : ""}</span>
                    {next.kind === "advance" && (
                      <span className={`mt-0.5 block font-semibold ${next.hoursLeft < 24 ? "text-option" : ""}`}>
                        Zaliczka {pln(next.amount)} do {formatDue(next.due)} · {hoursLeftLabel(next.hoursLeft)}
                      </span>
                    )}
                    {next.kind === "balance" && (
                      <span className="mt-0.5 block text-muted">
                        Zaliczka wpłacona · dopłata {pln(next.amount)} do {formatShort(next.dueDay)}{next.overdue ? " (po terminie)" : ""}
                      </span>
                    )}
                    {b.kind === "BOOKING" && b.status === "PAID" && <span className="mt-0.5 block text-muted">Opłacona w całości ({pln(paid)})</span>}
                  </Link>
                ))}
                {state !== "wolny" && freeNights.length > 0 && (
                  <p className="mt-2 text-xs text-lake">Wolne noce w tym terminie: {freeNights.map(formatShort).join(", ")}</p>
                )}
                {state === "wolny" && (
                  <Link href={`/admin/rezerwacje/nowa?jacht=${y.id}&od=${od}&do=${to}`} className="mt-2 inline-block text-sm font-semibold text-lake">+ Dodaj rezerwację</Link>
                )}
              </article>
            ))}
          </section>
        );
      })}

      <p className="text-xs text-muted">
        Założenie robocze: zaliczka {raw.advancePercent}% ceny, termin wpłaty = koniec opcji ({raw.optionHoldHours} h od rezerwacji, potem termin wraca do puli),
        dopłata {raw.balanceDueDays} dni przed rejsem. Zasady ustalimy na końcu.
      </p>
    </div>
  );
}

function overlap(b: { startDate: Date; endDate: Date }, od: ISODate, to: ISODate) {
  const s = toISO(b.startDate) > od ? toISO(b.startDate) : od;
  const e = toISO(b.endDate) < to ? toISO(b.endDate) : to;
  return Math.max(0, diffDays(s, e));
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={active ? "true" : undefined}
      className={`badge min-h-10 shrink-0 px-3.5 text-sm whitespace-nowrap ${active ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-line"}`}>{children}</Link>
  );
}
