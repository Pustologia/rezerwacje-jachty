"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { addDays, diffDays, formatPL, monthName, nights, weekday, type ISODate } from "@/lib/domain/dates";
import { isSeasonNight, validateStay, type SeasonRules } from "@/lib/domain/rules";
import type { PeriodPrice } from "@/lib/domain/pricing";

export interface UnitBusy {
  ranges: { start: ISODate; end: ISODate }[];
}

const WD = ["pn", "wt", "śr", "cz", "pt", "sb", "nd"];

/** Kalendarz dostępności typu jachtu: noc jest wolna, gdy przynajmniej jeden egzemplarz jest wolny. */
export function AvailabilityCalendar({ slug, units, periods, rules, today, months, initialIndex = 0, people }: {
  slug: string; people?: number; units: UnitBusy[]; periods: PeriodPrice[]; rules: SeasonRules; today: ISODate; months: { y: number; m: number }[]; initialIndex?: number;
}) {
  const [start, setStart] = useState<ISODate | null>(null);
  const [end, setEnd] = useState<ISODate | null>(null);
  const [monthIdx, setMonthIdx] = useState(Math.max(0, initialIndex));

  const unitFree = (u: UnitBusy, s: ISODate, e: ISODate) => !u.ranges.some((r) => s < r.end && r.start < e);
  const nightFree = (d: ISODate) => units.some((u) => unitFree(u, d, addDays(d, 1)));
  const freeUnits = (s: ISODate, e: ISODate) => units.filter((u) => unitFree(u, s, e)).length;
  const rangeFree = (s: ISODate, e: ISODate) => freeUnits(s, e) > 0;
  const priceOf = (d: ISODate) => periods.find((p) => d >= p.start && d < p.end)?.pricePerNight;

  function pick(d: ISODate) {
    if (isSeasonNight(d, rules)) {
      // W sezonie klik w sobotę wybiera cały tydzień.
      if (weekday(d) !== rules.changeoverWeekday) return;
      if (start && !end && d > start && weekday(start) === rules.changeoverWeekday) {
        setEnd(d);
        return;
      }
      setStart(d);
      setEnd(addDays(d, 7));
      return;
    }
    if (!start || end) {
      setStart(d);
      setEnd(null);
    } else if (d > start) setEnd(d);
    else setStart(d);
  }

  const error = start && end ? validateStay(start, end, rules, today)?.message ?? (rangeFree(start, end) ? null : "W tym terminie nie ma wolnego egzemplarza.") : null;
  const total = start && end ? nights(start, end).reduce((s, d) => s + (priceOf(d) ?? 0), 0) : 0;

  const { y, m } = months[monthIdx];
  const days = useMemo(() => {
    const first = `${y}-${String(m + 1).padStart(2, "0")}-01`;
    const lead = (weekday(first) + 6) % 7;
    const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return { lead, list: Array.from({ length: count }, (_, i) => addDays(first, i)) };
  }, [y, m]);

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" className="btn-ghost px-3" onClick={() => setMonthIdx((i) => Math.max(0, i - 1))} disabled={monthIdx === 0} aria-label="Poprzedni miesiąc">‹</button>
        <h3 className="font-bold">{monthName(m)} {y}</h3>
        <button type="button" className="btn-ghost px-3" onClick={() => setMonthIdx((i) => Math.min(months.length - 1, i + 1))} disabled={monthIdx === months.length - 1} aria-label="Następny miesiąc">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {WD.map((w) => <div key={w}>{w}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: days.lead }, (_, i) => <div key={"l" + i} />)}
        {days.list.map((d) => {
          const past = d < today;
          const free = nightFree(d);
          const price = priceOf(d);
          const season = isSeasonNight(d, rules);
          const selectable = !past && free && price != null && (!season || weekday(d) === rules.changeoverWeekday || (start != null && !end));
          const inSel = start && (end ? d >= start && d < end : d === start);
          return (
            <button key={d} type="button" onClick={() => selectable && pick(d)} disabled={!selectable && !(start && !end && d > start)}
              aria-label={`${formatPL(d)}${free ? "" : ", zajęte"}`} aria-pressed={!!inSel}
              className={`flex min-h-12 flex-col items-center justify-center rounded-md text-sm leading-tight
                ${inSel ? "bg-lake text-white" : past ? "text-gray-300" : !free ? "bg-gray-100 text-gray-400 line-through" : season ? "bg-lake-50" : "bg-white hover:bg-lake-50"}
                ${season && weekday(d) === rules.changeoverWeekday && !inSel && free && !past ? "ring-1 ring-lake" : ""}`}>
              <span className="font-semibold">{Number(d.slice(8))}</span>
              {price != null && !past && free && <span className={`text-[10px] ${inSel ? "text-white/80" : "text-muted"}`}>{Math.round(price / 100)}</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
        <span><span className="mr-1 inline-block size-3 rounded bg-lake-50 align-middle ring-1 ring-lake" />sezon: wybierz sobotę</span>
        <span><span className="mr-1 inline-block size-3 rounded bg-gray-100 align-middle" />zajęte</span>
        <span>liczby = zł za dobę</span>
      </div>

      <div className="mt-4 border-t border-line pt-4">
        {start && end ? (
          <>
            <p className="text-sm">{formatPL(start)} – {formatPL(end)} · {diffDays(start, end)} dób</p>
            {!error && units.length > 1 && (() => {
              const f = freeUnits(start, end);
              return <p className={`mt-1 text-sm font-semibold ${f <= 2 ? "text-option" : "text-lake"}`}>{f === 1 ? "Ostatni wolny jacht w tym terminie" : `Wolne jachty w tym terminie: ${f} z ${units.length}`}</p>;
            })()}
            {error ? (
              <p role="alert" className="mt-2 rounded-lg bg-option-50 p-3 text-sm text-option">{error}</p>
            ) : (
              <>
                <p className="mt-1 font-display text-xl font-bold">{Math.round(total / 100).toLocaleString("pl-PL")} zł <span className="text-sm font-normal text-muted">za czarter, bez dodatków</span></p>
                <Link href={`/rezerwacja/${slug}?od=${start}&do=${end}${people ? `&osoby=${people}` : ""}`} className="btn-primary mt-3 w-full">Rezerwuj ten termin</Link>
              </>
            )}
          </>
        ) : (
          <p className="text-sm text-muted">{start ? "Wybierz dzień zwrotu." : "Wybierz dzień przyjazdu w kalendarzu."}</p>
        )}
      </div>
    </div>
  );
}
