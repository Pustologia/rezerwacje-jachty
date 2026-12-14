import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { ACTIVE, expireOptions } from "@/lib/bookings";
import { addDays, diffDays, isISODate, toISO, todayISO, weekday, weekdayShort, type ISODate } from "@/lib/domain/dates";
import { dbDate, getSettings } from "@/lib/season";
import { isSeasonNight } from "@/lib/domain/rules";
import { formatDue } from "@/lib/domain/booking-money";

export const metadata: Metadata = { title: "Kalendarz floty" };

const COLOR = {
  OPTION: "bg-option-50 text-option border border-dashed border-option",
  CONFIRMED: "bg-lake text-white",
  PAID: "bg-navy text-white",
  BLOCK: "stripes text-gray-800",
} as const;

export default async function FleetCalendar({ searchParams }: { searchParams: Promise<{ od?: string; dni?: string; typ?: string }> }) {
  const sp = await searchParams;
  await expireOptions();
  const today = todayISO();
  let start: ISODate = sp.od && isISODate(sp.od) ? sp.od : today;
  if (!sp.od) start = addDays(start, -((weekday(start) + 1) % 7)); // od ostatniej soboty
  const days = Math.min(Math.max(Number(sp.dni) || 14, 7), 42);
  const end = addDays(start, days);
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
  const { rules } = await getSettings();

  const yachts = await prisma.yacht.findMany({
    where: { active: true, ...(sp.typ ? { yachtTypeId: sp.typ } : {}) },
    orderBy: { sortOrder: "asc" },
    include: {
      yachtType: true,
      bookings: {
        where: { status: { in: ACTIVE }, startDate: { lt: dbDate(end) }, endDate: { gt: dbDate(start) } },
        include: { customer: true },
        orderBy: { startDate: "asc" },
      },
    },
  });
  const types = await prisma.yachtType.findMany({ where: { yachts: { some: { active: true } } }, orderBy: { sortOrder: "asc" } });
  const typ = sp.typ ? `&typ=${sp.typ}` : "";
  const nav = (d: number) => `/admin/kalendarz?od=${addDays(start, d)}&dni=${days}${typ}`;
  // Egzemplarze pogrupowane po typie; nad każdą grupą wiersz „ile wolnych” na każdą noc.
  const groups = types
    .map((t) => ({ type: t, yachts: yachts.filter((y) => y.yachtTypeId === t.id) }))
    .filter((g) => g.yachts.length);
  const freeOn = (g: (typeof groups)[number], d: ISODate) =>
    g.yachts.filter((y) => !y.bookings.some((b) => toISO(b.startDate) <= d && d < toISO(b.endDate))).length;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Kalendarz floty</h1>
        <div className="flex items-center gap-1">
          <Link href={nav(-7)} className="btn-ghost px-3" aria-label="Tydzień wcześniej">‹</Link>
          <Link href={`/admin/kalendarz${typ ? `?${typ.slice(1)}` : ""}`} className="btn-ghost">Dziś</Link>
          <Link href={nav(7)} className="btn-ghost px-3" aria-label="Tydzień później">›</Link>
          <Link href={`/admin/kalendarz?od=${start}&dni=${days === 14 ? 28 : 14}${typ}`} className="btn-ghost">{days === 14 ? "4 tyg." : "2 tyg."}</Link>
          <Link href={`/admin/kalendarz?od=${rules.weeklyStart}&dni=28${typ}`} className="btn-ghost">Sezon</Link>
        </div>
      </div>
      {types.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[{ id: "", label: "Wszystkie" }, ...types.map((t) => ({ id: t.id, label: t.shortName || t.model }))].map((t) => (
            <Link key={t.id} href={`/admin/kalendarz?od=${start}&dni=${days}${t.id ? `&typ=${t.id}` : ""}`} aria-current={(sp.typ ?? "") === t.id ? "true" : undefined}
              className={`badge min-h-9 px-3 text-sm whitespace-nowrap ${(sp.typ ?? "") === t.id ? "bg-navy text-white" : "bg-sand text-navy"}`}>{t.label}</Link>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-3 text-xs text-muted">
        <span><i className="mr-1 inline-block size-3 rounded border border-dashed border-option bg-option-50 align-middle" />wstępna (czeka na zaliczkę)</span>
        <span><i className="mr-1 inline-block size-3 rounded bg-lake align-middle" />potwierdzona</span>
        <span><i className="mr-1 inline-block size-3 rounded bg-navy align-middle" />opłacona</span>
        <span><i className="stripes mr-1 inline-block size-3 rounded align-middle" />blokada</span>
        <span>puste pole = wolne, dotknij, aby dodać</span>
        <span>liczba w wierszu typu = ile jachtów wolnych tej nocy</span>
      </div>
      <div className="card overflow-x-auto">
        <table className="border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 w-28 min-w-28 bg-white px-2 py-2 text-left sm:w-44 sm:min-w-44">Jacht</th>
              {dates.map((d) => (
                <th key={d} className={`min-w-10 px-0.5 py-1 text-center font-normal ${d === today ? "bg-lake-50 font-bold text-lake" : isSeasonNight(d, rules) ? "bg-sand" : ""} ${weekday(d) === 6 ? "border-l-2 border-lake/40" : ""}`}>
                  <div>{weekdayShort(d)}</div>
                  <div className="text-sm">{Number(d.slice(8))}</div>
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((g) => (
          <tbody key={g.type.id}>
            <tr>
              <th scope="rowgroup" className="sticky left-0 z-10 border-b border-line bg-sand px-2 py-1.5 text-left text-sm font-bold">
                {g.type.shortName || g.type.model} <span className="font-normal text-muted">· {g.yachts.length} szt.</span>
              </th>
              {dates.map((d) => {
                const f = freeOn(g, d);
                return (
                  <td key={d} title={`wolne: ${f} z ${g.yachts.length}`} className={`border-b border-line bg-sand px-0.5 text-center text-[11px] font-semibold ${f === 0 ? "text-option" : "text-lake"} ${weekday(d) === 6 ? "border-l-2 border-l-lake/40" : ""}`}>
                    {f}
                  </td>
                );
              })}
            </tr>
            {g.yachts.map((y) => {
              const cells: React.ReactNode[] = [];
              let cursor = start;
              for (const b of y.bookings) {
                const bs = toISO(b.startDate) < start ? start : toISO(b.startDate);
                const be = toISO(b.endDate) > end ? end : toISO(b.endDate);
                for (; cursor < bs; cursor = addDays(cursor, 1)) cells.push(<FreeCell key={cursor} yachtId={y.id} d={cursor} />);
                const span = diffDays(bs, be);
                if (span <= 0) continue;
                const color = b.kind === "BLOCK" ? COLOR.BLOCK : COLOR[b.status as keyof typeof COLOR];
                cells.push(
                  <td key={b.id} colSpan={span} className="border-b border-line p-0.5">
                    <Link href={`/admin/rezerwacje/${b.id}`} className={`flex h-10 items-center overflow-hidden rounded-md px-2 font-semibold whitespace-nowrap ${color}`}>
                      {b.kind === "BLOCK" ? "blokada" : b.customer ? `${b.customer.lastName}` : b.number}
                      {b.status === "OPTION" && b.optionExpiresAt && <span className="ml-1 font-normal">· zaliczka do {formatDue(b.optionExpiresAt)}</span>}
                    </Link>
                  </td>,
                );
                cursor = be;
              }
              for (; cursor < end; cursor = addDays(cursor, 1)) cells.push(<FreeCell key={cursor} yachtId={y.id} d={cursor} />);
              return (
                <tr key={y.id}>
                  <th scope="row" className="sticky left-0 z-10 w-28 max-w-28 border-b border-line bg-white px-2 text-left font-semibold sm:w-44 sm:max-w-44">
                    <span className="block truncate">{y.name}</span>
                    <span className="block truncate text-[10px] font-normal text-muted">{y.yachtType.yearLabel}</span>
                  </th>
                  {cells}
                </tr>
              );
            })}
          </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}

function FreeCell({ yachtId, d }: { yachtId: string; d: ISODate }) {
  return (
    <td className="border-b border-line p-0.5">
      <Link href={`/admin/rezerwacje/nowa?jacht=${yachtId}&od=${d}`} aria-label={`Dodaj od ${d}`} className="block h-10 rounded-md hover:bg-lake-50" />
    </td>
  );
}
