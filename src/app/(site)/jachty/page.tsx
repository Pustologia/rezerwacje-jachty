import type { Metadata } from "next";
import { YachtCard, fromPrice } from "@/components/YachtCard";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Flota" };

export default async function Fleet({ searchParams }: { searchParams: Promise<{ typ?: string; osoby?: string }> }) {
  const sp = await searchParams;
  const people = Number(sp.osoby) || undefined;
  const types = await prisma.yachtType.findMany({
    where: {
      bookableOnline: true,
      ...(sp.typ === "motor" ? { category: "MOTOR" } : sp.typ === "zagiel" ? { category: "SAIL" } : {}),
      ...(people ? { maxPeople: { gte: people } } : {}),
    },
    orderBy: { sortOrder: "asc" },
    include: { prices: true, _count: { select: { yachts: true } } },
  });
  const chip = (href: string, label: string, active: boolean) => (
    <a href={href} className={`badge min-h-9 px-3 ${active ? "bg-navy text-white" : "bg-sand text-navy"}`}>{label}</a>
  );
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold">Nasza flota</h1>
      <p className="mt-2 text-muted">Ceny za dobę zależą od terminu. Wybierz jacht, aby zobaczyć kalendarz i dokładną cenę.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {chip("/jachty", "Wszystkie", !sp.typ && !people)}
        {chip("/jachty?typ=zagiel", "Żaglowe", sp.typ === "zagiel")}
        {chip("/jachty?typ=motor", "Motorowe", sp.typ === "motor")}
        {chip("/jachty?osoby=8", "8+ osób", people === 8)}
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {types.map((t) => (
          <YachtCard key={t.id} type={t} href={`/jachty/${t.slug}`} priceLabel={fromPrice(Math.min(...t.prices.map((p) => p.pricePerNight)))}
            extra={`${t._count.yachts} ${t._count.yachts === 1 ? "jacht" : "jachty"}`} />
        ))}
      </div>
    </div>
  );
}
