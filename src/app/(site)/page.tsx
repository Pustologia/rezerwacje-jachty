import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { YachtCard, fromPrice } from "@/components/YachtCard";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/season";
import { formatPL, todayISO } from "@/lib/domain/dates";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { rules } = await getSettings();
  const types = await prisma.yachtType.findMany({
    where: { bookableOnline: true },
    orderBy: { sortOrder: "asc" },
    include: { prices: true },
  });
  const featured = types.filter((t) => /VIP/.test(t.model)).slice(-6).reverse();

  return (
    <>
      <section className="bg-navy text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-[#7fc4ca]">Port Bocianie Gniazdo · Ryn</p>
            <h1 className="text-3xl font-bold leading-tight sm:text-5xl">Jacht na Mazurach zarezerwujesz w 3 minuty</h1>
            <p className="mt-4 max-w-xl text-white/80">
              Widzisz wolne terminy i pełną cenę od razu, z dodatkami. Termin trzymamy dla Ciebie 48 godzin na wpłatę zaliczki.
            </p>
            <ul className="mt-6 grid gap-2 text-sm text-white/80 sm:grid-cols-2">
              <li>✓ Sezon {formatPL(rules.weeklyStart, false)} – {formatPL(rules.weeklyEnd, false)}: sobota–sobota</li>
              <li>✓ Poza sezonem od {rules.minNightsOffSeason} dób</li>
              <li>✓ Umowa PDF od razu po rezerwacji</li>
              <li>✓ Ponad 20 typów jachtów</li>
            </ul>
          </div>
          <div className="text-ink">
            <SearchForm rules={rules} today={todayISO()} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-10">
        <h2 className="text-2xl font-bold">Jacht na ile osób?</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { n: 4, t: "Para lub mała rodzina", d: "jachty 5–6 koi" },
            { n: 6, t: "Rodzina, paczka znajomych", d: "jachty 6+2 koi" },
            { n: 8, t: "Większa grupa", d: "jachty 6+2 i 8+2 koi" },
            { n: 10, t: "Duża załoga", d: "jachty 8+2 koi" },
          ].map((x) => (
            <Link key={x.n} href={`/jachty?osoby=${x.n}`} className="card p-4 transition hover:border-lake hover:shadow-md">
              <span className="font-display text-3xl font-bold text-lake">{x.n}+</span>
              <span className="block font-semibold">{x.t}</span>
              <span className="block text-sm text-muted">{x.d}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-bold">Najczęściej wybierane</h2>
          <Link href="/jachty" className="text-sm font-semibold text-lake">Cała flota →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((t) => (
            <YachtCard key={t.id} type={t} href={`/jachty/${t.slug}`} priceLabel={fromPrice(Math.min(...t.prices.map((p) => p.pricePerNight)))} priceNote="za dobę" />
          ))}
        </div>
      </section>
    </>
  );
}
