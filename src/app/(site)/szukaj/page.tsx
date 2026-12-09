import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { YachtCard } from "@/components/YachtCard";
import { searchTypes } from "@/lib/bookings";
import { getSettings } from "@/lib/season";
import { formatPL, todayISO } from "@/lib/domain/dates";
import { validateStay } from "@/lib/domain/rules";
import { pln } from "@/lib/domain/pricing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wolne jachty" };

export default async function Search({ searchParams }: { searchParams: Promise<{ od?: string; do?: string; osoby?: string }> }) {
  const sp = await searchParams;
  const { rules } = await getSettings();
  const today = todayISO();
  const start = sp.od ?? "";
  const end = sp.do ?? "";
  const err = validateStay(start, end, rules, today);
  const people = Number(sp.osoby) || undefined;
  const results = err ? [] : await searchTypes(start, end, people);
  const q = new URLSearchParams({ od: start, do: end });

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[340px_1fr]">
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <SearchForm rules={rules} today={today} initial={sp} />
      </aside>
      <section>
        {err ? (
          <p className="card p-4 text-option">{err.message}</p>
        ) : (
          <>
            <h1 className="text-2xl font-bold">
              {results.length ? `${results.length} wolnych typów jachtów` : "Brak wolnych jachtów"}
            </h1>
            <p className="mt-1 text-muted">
              {formatPL(start)} – {formatPL(end)}{people ? ` · ${people} os.` : ""} · cena za cały czarter ze sprzątaniem
            </p>
            {!results.length && (
              <p className="mt-4 text-muted">Spróbuj innego tygodnia albo <Link className="text-lake underline" href="/jachty">zobacz kalendarze floty</Link>.</p>
            )}
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {results.map(({ type, freeCount, quote }) => (
                <YachtCard key={type.id} type={type} href={`/rezerwacja/${type.slug}?${q}`} priceLabel={pln(quote.total)}
                  extra={freeCount === 1 ? "ostatni wolny" : `${freeCount} wolne`} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
