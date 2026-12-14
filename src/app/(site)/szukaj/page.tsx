import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { YachtCard } from "@/components/YachtCard";
import { searchTypes } from "@/lib/bookings";
import { getSettings } from "@/lib/season";
import { formatPL, formatShort, todayISO } from "@/lib/domain/dates";
import { validateStay } from "@/lib/domain/rules";
import { pln } from "@/lib/domain/pricing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wolne jachty" };

const SORTS = [
  { key: "dopasowanie", label: "Najlepiej dopasowane" },
  { key: "cena", label: "Najtańsze" },
  { key: "osoby", label: "Najwięcej miejsc" },
] as const;

export default async function Search({ searchParams }: { searchParams: Promise<{ od?: string; do?: string; osoby?: string; sort?: string }> }) {
  const sp = await searchParams;
  const { rules } = await getSettings();
  const today = todayISO();
  const start = sp.od ?? "";
  const end = sp.do ?? "";
  const err = validateStay(start, end, rules, today);
  const people = Number(sp.osoby) || undefined;
  const sort = SORTS.find((s) => s.key === sp.sort)?.key ?? (people ? "dopasowanie" : "cena");
  const results = err ? [] : await searchTypes(start, end, people);
  results.sort((a, b) =>
    sort === "osoby"
      ? b.type.maxPeople - a.type.maxPeople || a.quote.total - b.quote.total
      : sort === "dopasowanie"
        ? a.type.maxPeople - b.type.maxPeople || a.quote.total - b.quote.total // najmniejszy jacht, który mieści grupę
        : a.quote.total - b.quote.total,
  );
  const base = new URLSearchParams({ od: start, do: end, ...(people ? { osoby: String(people) } : {}) });
  const withSort = (k: string) => `/szukaj?${new URLSearchParams({ ...Object.fromEntries(base), sort: k })}`;

  const summary = err ? "Zmień termin" : `${formatShort(start)}–${formatShort(end)} · ${people ? `${people} os.` : "dowolna liczba osób"}`;

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[340px_1fr] lg:py-8">
      <aside className="lg:sticky lg:top-20 lg:self-start">
        {/* Na telefonie formularz zwinięty do jednego paska, żeby wyniki były od razu widoczne. */}
        <details className="group lg:hidden" open={!!err}>
          <summary className="card flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-semibold">
            <span>{summary}</span>
            <span className="text-sm text-lake">Zmień</span>
          </summary>
          <div className="mt-2"><SearchForm rules={rules} today={today} initial={sp} /></div>
        </details>
        <div className="hidden lg:block"><SearchForm rules={rules} today={today} initial={sp} /></div>
      </aside>
      <section>
        {err ? (
          <p className="card p-4 text-option">{err.message}</p>
        ) : (
          <>
            <h1 className="text-2xl font-bold">
              {results.length ? `${results.length} wolnych jachtów` : "Brak wolnych jachtów"}{people ? ` dla ${people} osób` : ""}
            </h1>
            <p className="mt-1 text-muted">{formatPL(start)} – {formatPL(end)} · cena za cały czarter ze sprzątaniem</p>
            {results.length > 1 && (
              <nav aria-label="Sortowanie" className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {SORTS.filter((s) => people || s.key !== "dopasowanie").map((s) => (
                  <Link key={s.key} href={withSort(s.key)} aria-current={s.key === sort ? "true" : undefined}
                    className={`badge min-h-9 px-3 whitespace-nowrap ${s.key === sort ? "bg-navy text-white" : "bg-sand text-navy"}`}>{s.label}</Link>
                ))}
              </nav>
            )}
            {!results.length && (
              <p className="mt-4 text-muted">
                {people ? <>Spróbuj innego tygodnia lub <Link className="text-lake underline" href={`/szukaj?od=${start}&do=${end}`}>pokaż jachty dla dowolnej liczby osób</Link>.</> : <>Spróbuj innego tygodnia albo <Link className="text-lake underline" href="/jachty">zobacz kalendarze floty</Link>.</>}
              </p>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
              {results.map(({ type, freeCount, quote }) => (
                <YachtCard key={type.id} type={type} href={`/rezerwacja/${type.slug}?${base}`} priceLabel={pln(quote.total)}
                  priceNote={`za ${quote.nights} dób`} extra={freeCount === 1 ? "ostatni wolny" : freeCount === 2 ? "ostatnie 2 wolne" : undefined} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
