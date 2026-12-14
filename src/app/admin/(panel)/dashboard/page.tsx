import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/season";
import { diffDays, formatShort, nowMs, toISO } from "@/lib/domain/dates";
import { pln } from "@/lib/domain/pricing";

export const metadata: Metadata = { title: "Raporty" };

function Bar({ label, value, max, text }: { label: string; value: number; max: number; text: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-2 text-sm">
      <span className="truncate">{label}</span>
      <span className="h-3 rounded-full bg-lake-50"><span className="block h-3 rounded-full bg-lake" style={{ width: `${max ? Math.round((value / max) * 100) : 0}%` }} /></span>
      <span className="w-16 text-right tabular-nums">{text}</span>
    </li>
  );
}

export default async function Dashboard() {
  await requireAdmin("OWNER");
  const { rules } = await getSettings();
  const sStart = rules.weeklyStart;
  const sEnd = rules.weeklyEnd;
  const seasonNights = diffDays(sStart, sEnd);

  const [types, bookings, searches] = await Promise.all([
    prisma.yachtType.findMany({ include: { yachts: { where: { active: true } } }, orderBy: { sortOrder: "asc" } }),
    prisma.booking.findMany({ where: { kind: "BOOKING", status: { in: ["OPTION", "CONFIRMED", "PAID"] } }, include: { yacht: true } }),
    prisma.searchLog.findMany({ where: { at: { gte: new Date(nowMs() - 30 * 86400_000) } } }),
  ]);
  const firm = bookings.filter((b) => b.status !== "OPTION");
  const revenue = firm.reduce((s, b) => s + b.totalPrice, 0);
  const pipeline = bookings.filter((b) => b.status === "OPTION").reduce((s, b) => s + b.totalPrice, 0);
  const avgLen = bookings.length ? bookings.reduce((s, b) => s + diffDays(toISO(b.startDate), toISO(b.endDate)), 0) / bookings.length : 0;

  const occ = types
    .filter((t) => t.yachts.length)
    .map((t) => {
      const ids = new Set(t.yachts.map((y) => y.id));
      const booked = firm.filter((b) => ids.has(b.yachtId)).reduce((s, b) => {
        const a = toISO(b.startDate) > sStart ? toISO(b.startDate) : sStart;
        const z = toISO(b.endDate) < sEnd ? toISO(b.endDate) : sEnd;
        return s + Math.max(0, diffDays(a, z));
      }, 0);
      return { label: `${t.model} ${t.yearLabel} (${t.yachts.length} szt.)`, booked, units: t.yachts.length, pct: Math.round((booked / (seasonNights * t.yachts.length)) * 100), count: firm.filter((b) => ids.has(b.yachtId)).length };
    })
    .sort((a, b) => b.pct - a.pct);
  const totalUnits = types.reduce((s, t) => s + t.yachts.length, 0);
  // Obłożenie całej floty ważone liczbą egzemplarzy (typ z 10 jachtami waży więcej niż z 4).
  const totalOcc = totalUnits ? Math.round((occ.reduce((s, o) => s + o.booked, 0) / (seasonNights * totalUnits)) * 100) : 0;

  const byWeek = new Map<string, { n: number; zero: number }>();
  for (const s of searches) {
    const k = toISO(s.startDate);
    const e = byWeek.get(k) ?? { n: 0, zero: 0 };
    e.n++;
    if (!s.results) e.zero++;
    byWeek.set(k, e);
  }
  const topWeeks = [...byWeek.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 8);
  const maxWeek = topWeeks[0]?.[1].n ?? 0;

  const kpi = [
    ["Przychód (potwierdzone)", pln(revenue)],
    ["W opcjach (do potwierdzenia)", pln(pipeline)],
    ["Obłożenie sezonu (śr.)", `${totalOcc}%`],
    ["Śr. długość rejsu", `${avgLen.toFixed(1)} doby`],
    ["Wyszukiwania (30 dni)", String(searches.length)],
    ["Wyszukiwania bez wyników", String(searches.filter((s) => !s.results).length)],
  ];

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-bold">Raporty</h1>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpi.map(([k, v]) => (
          <div key={k} className="card p-3"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 font-display text-xl font-bold">{v}</dd></div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="font-bold">Obłożenie w sezonie {formatShort(sStart)}–{formatShort(sEnd)}</h2>
          <ul className="mt-3 grid gap-2">{occ.map((o) => <Bar key={o.label} label={o.label} value={o.pct} max={100} text={`${o.pct}%`} />)}</ul>
        </section>
        <section className="card p-4">
          <h2 className="font-bold">Najczęściej wyszukiwane terminy (30 dni)</h2>
          {topWeeks.length ? (
            <ul className="mt-3 grid gap-2">{topWeeks.map(([d, v]) => <Bar key={d} label={`od ${formatShort(d)}${v.zero ? ` (${v.zero}× brak)` : ""}`} value={v.n} max={maxWeek} text={String(v.n)} />)}</ul>
          ) : <p className="mt-3 text-sm text-muted">Brak danych – pojawią się po pierwszych wyszukiwaniach.</p>}
        </section>
      </div>
    </div>
  );
}
