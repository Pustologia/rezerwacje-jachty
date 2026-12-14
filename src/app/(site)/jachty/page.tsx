import type { Metadata } from "next";
import Link from "next/link";
import { YachtCard, fromPrice } from "@/components/YachtCard";
import { prisma } from "@/lib/db";
import { plural } from "@/lib/domain/yacht-specs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Flota" };

const PEOPLE = [4, 6, 8, 10];

export default async function Fleet({ searchParams }: { searchParams: Promise<{ typ?: string; osoby?: string; sort?: string }> }) {
  const sp = await searchParams;
  const people = Number(sp.osoby) || undefined;
  const types = await prisma.yachtType.findMany({
    where: {
      bookableOnline: true,
      ...(sp.typ === "motor" ? { category: "MOTOR" } : sp.typ === "zagiel" ? { category: "SAIL" } : {}),
      ...(people ? { maxPeople: { gte: people } } : {}),
    },
    include: { prices: true, _count: { select: { yachts: { where: { active: true } } } } },
  });
  const hasMotor = await prisma.yachtType.count({ where: { bookableOnline: true, category: "MOTOR" } });
  const minPrice = (t: (typeof types)[number]) => Math.min(...t.prices.map((p) => p.pricePerNight));
  const sort = sp.sort === "cena" ? "cena" : "osoby";
  types.sort((a, b) => (sort === "cena" ? minPrice(a) - minPrice(b) : a.maxPeople - b.maxPeople || minPrice(a) - minPrice(b)));

  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ typ: sp.typ, osoby: sp.osoby, sort: sp.sort, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/jachty${q.size ? `?${q}` : ""}`;
  };
  const chip = (to: string, label: string, active: boolean) => (
    <Link href={to} aria-current={active ? "true" : undefined} className={`badge min-h-10 px-3.5 text-sm whitespace-nowrap ${active ? "bg-navy text-white" : "bg-sand text-navy"}`}>{label}</Link>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold">Nasza flota</h1>
      <p className="mt-2 text-muted">Wybierz, ile osób płynie. Ceny za dobę zależą od terminu, dokładną cenę zobaczysz w kalendarzu jachtu.</p>

      <div className="mt-5">
        <p className="label">Ile osób płynie?</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {chip(href({ osoby: undefined }), "Wszystkie", !people)}
          {PEOPLE.map((n) => chip(href({ osoby: String(n) }), `${n}+ osób`, people === n))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {hasMotor > 0 && (
          <>
            {chip(href({ typ: undefined }), "Żaglowe i motorowe", !sp.typ)}
            {chip(href({ typ: "zagiel" }), "Żaglowe", sp.typ === "zagiel")}
            {chip(href({ typ: "motor" }), "Motorowe", sp.typ === "motor")}
            <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
          </>
        )}
        {chip(href({ sort: undefined }), "Od najmniejszych", sort === "osoby")}
        {chip(href({ sort: "cena" }), "Od najtańszych", sort === "cena")}
      </div>

      <p className="mt-5 text-sm text-muted">{types.length} {plural(types.length, "typ", "typy", "typów")} jachtów{people ? ` dla min. ${people} osób` : ""}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {types.map((t) => (
          <YachtCard key={t.id} type={t} href={`/jachty/${t.slug}${people ? `?osoby=${people}` : ""}`} priceLabel={fromPrice(minPrice(t))} priceNote="za dobę" units={t._count.yachts} />
        ))}
      </div>
    </div>
  );
}
