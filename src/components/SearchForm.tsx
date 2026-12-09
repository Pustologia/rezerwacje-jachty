"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, formatPL, formatShort } from "@/lib/domain/dates";
import { seasonWeeks, validateStay, type SeasonRules } from "@/lib/domain/rules";

export function SearchForm({ rules, today, initial }: { rules: SeasonRules; today: string; initial?: { od?: string; do?: string; osoby?: string } }) {
  const router = useRouter();
  const weeks = useMemo(() => seasonWeeks(rules).filter((w) => w.start >= today), [rules, today]);
  const initialIsWeek = initial?.od ? weeks.some((w) => w.start === initial.od && w.end === initial.do) : true;
  const [mode, setMode] = useState<"week" | "days">(initialIsWeek && weeks.length ? "week" : "days");
  const [week, setWeek] = useState(initialIsWeek && initial?.od ? initial.od : (weeks[2]?.start ?? weeks[0]?.start ?? ""));
  const [weeksCount, setWeeksCount] = useState(1);
  const [od, setOd] = useState(initial?.od ?? "");
  const [doo, setDo] = useState(initial?.do ?? "");
  const [osoby, setOsoby] = useState(initial?.osoby ?? "");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const start = mode === "week" ? week : od;
    const end = mode === "week" ? addDays(week, 7 * weeksCount) : doo;
    const err = validateStay(start, end, rules, today);
    if (err) return setError(err.message);
    setError(null);
    const p = new URLSearchParams({ od: start, do: end });
    if (osoby) p.set("osoby", osoby);
    router.push(`/szukaj?${p}`);
  }

  return (
    <form onSubmit={submit} className="card p-4 shadow-lg sm:p-5" id="szukaj">
      <div role="tablist" className="mb-4 grid grid-cols-2 rounded-lg bg-sand p-1 text-sm font-semibold">
        <button type="button" role="tab" aria-selected={mode === "week"} onClick={() => setMode("week")}
          className={`min-h-10 rounded-md ${mode === "week" ? "bg-white text-navy shadow" : "text-muted"}`}>
          Tydzień w sezonie
        </button>
        <button type="button" role="tab" aria-selected={mode === "days"} onClick={() => setMode("days")}
          className={`min-h-10 rounded-md ${mode === "days" ? "bg-white text-navy shadow" : "text-muted"}`}>
          Dowolne dni
        </button>
      </div>

      {mode === "week" ? (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label className="label" htmlFor="week">Sobota przyjazdu</label>
            <select id="week" className="field" value={week} onChange={(e) => setWeek(e.target.value)}>
              {weeks.map((w) => (
                <option key={w.start} value={w.start}>
                  {formatShort(w.start)} – {formatShort(w.end)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="weeks">Długość</label>
            <select id="weeks" className="field" value={weeksCount} onChange={(e) => setWeeksCount(Number(e.target.value))}>
              <option value={1}>1 tydzień</option>
              <option value={2}>2 tygodnie</option>
              <option value={3}>3 tygodnie</option>
            </select>
          </div>
          <p className="text-xs text-muted sm:col-span-2">
            Od {formatPL(rules.weeklyStart, false)} do {formatPL(rules.weeklyEnd, false)} czarter tylko od soboty do soboty.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="od">Przyjazd</label>
            <input id="od" type="date" className="field" min={today} value={od} onChange={(e) => setOd(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="do">Zwrot</label>
            <input id="do" type="date" className="field" min={od || today} value={doo} onChange={(e) => setDo(e.target.value)} required />
          </div>
          <p className="col-span-2 text-xs text-muted">Poza sezonem dowolne dni, minimum {rules.minNightsOffSeason} doby.</p>
        </div>
      )}

      <div className="mt-3">
        <label className="label" htmlFor="osoby">Liczba osób</label>
        <select id="osoby" className="field" value={osoby} onChange={(e) => setOsoby(e.target.value)}>
          <option value="">dowolna</option>
          {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <option key={n} value={n}>{n} os.</option>
          ))}
        </select>
      </div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-option-50 p-3 text-sm text-option">{error}</p>}
      <button className="btn-primary mt-4 w-full">Pokaż wolne jachty</button>
    </form>
  );
}
