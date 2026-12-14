import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AvailabilityCalendar } from "@/components/AvailabilityCalendar";
import { Capacity, YachtPhoto } from "@/components/YachtCard";
import { prisma } from "@/lib/db";
import { ACTIVE, expireOptions } from "@/lib/bookings";
import { getPriceTable, getSettings, SALES_YEAR, dbDate } from "@/lib/season";
import { todayISO, toISO } from "@/lib/domain/dates";
import { pln } from "@/lib/domain/pricing";
import { parseSections, parseSpecs, plural, specRows } from "@/lib/domain/yacht-specs";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = await prisma.yachtType.findUnique({ where: { slug: (await params).slug } });
  return { title: t ? `${t.model} (${t.yearLabel})` : "Jacht", description: t?.lead || undefined };
}

export default async function YachtPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ osoby?: string }> }) {
  const { slug } = await params;
  const people = Number((await searchParams).osoby) || undefined;
  const type = await prisma.yachtType.findUnique({ where: { slug }, include: { yachts: { where: { active: true } } } });
  if (!type || !type.bookableOnline) notFound();
  await expireOptions();
  const today = todayISO();
  const [{ rules }, table, bookings] = await Promise.all([
    getSettings(),
    getPriceTable(),
    prisma.booking.findMany({
      where: { yachtId: { in: type.yachts.map((y) => y.id) }, status: { in: ACTIVE }, endDate: { gte: dbDate(today) } },
      select: { yachtId: true, startDate: true, endDate: true },
    }),
  ]);
  const periods = table.get(type.id) ?? [];
  const units = type.yachts.map((y) => ({
    ranges: bookings.filter((b) => b.yachtId === y.id).map((b) => ({ start: toISO(b.startDate), end: toISO(b.endDate) })),
  }));
  const firstMonth = today.slice(0, 4) === String(SALES_YEAR) ? Number(today.slice(5, 7)) - 1 : 3;
  const months = Array.from({ length: 10 - firstMonth }, (_, i) => ({ y: SALES_YEAR, m: firstMonth + i })).filter((x) => x.m <= 9);
  const initial = 0;
  const specs = parseSpecs(type.specs);
  const sections = parseSections(type.sections);
  const n = type.yachts.length;
  const facts: [string, string][] = specs
    ? [
        ["Długość", `${specs.lengthM.toLocaleString("pl-PL")} m`],
        ["Zamykane kabiny", specs.closedCabins ? String(specs.closedCabins) : "brak"],
        ["Silnik", specs.engine.replace(/ \+ .*/, "")],
        ["Zanurzenie od", `${specs.draftMinM.toLocaleString("pl-PL")} m`],
      ]
    : [];

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1fr_400px]">
      <div className="min-w-0">
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-lake-50">
          <YachtPhoto type={type} sizes="(max-width: 1024px) 100vw, 700px" preload />
        </div>
        <h1 className="mt-6 text-3xl font-bold">{type.model} <span className="font-normal text-muted">· {type.yearLabel}</span></h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Capacity type={type} size="lg" />
          <span className="text-muted">{type.category === "MOTOR" ? "jacht motorowy" : "jacht żaglowy"}{n > 1 ? ` · ${n} ${plural(n, "jacht", "jachty", "jachtów")} tego typu we flocie` : ""}</span>
        </div>
        {people && people > type.maxPeople && (
          <p className="mt-3 rounded-lg bg-option-50 p-3 text-sm text-option">Ten jacht mieści maksymalnie {type.maxPeople} osób, a szukasz dla {people}.</p>
        )}
        {type.lead && <p className="mt-4 text-lg">{type.lead}</p>}

        {facts.length > 0 && (
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {facts.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-line p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
          </dl>
        )}

        {type.features.length > 0 && (
          <>
            <h2 className="mt-8 text-xl font-bold">Wyposażenie</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {type.features.map((f) => <li key={f} className="badge bg-sand px-3 py-1.5 text-sm text-navy">✓ {f}</li>)}
            </ul>
          </>
        )}

        {sections.map((sec) => (
          <section key={sec.title}>
            <h2 className="mt-8 text-xl font-bold">{sec.title}</h2>
            <p className="mt-2 leading-relaxed text-ink/85">{sec.text}</p>
          </section>
        ))}
        {type.description && <p className="mt-4 text-muted">{type.description}</p>}

        {specs && (
          <>
            <h2 className="mt-8 text-xl font-bold">Parametry</h2>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {specRows(type, specs).map(([k, v]) => (
                  <tr key={k} className="border-b border-line">
                    <th scope="row" className="py-2 pr-4 text-left font-normal text-muted">{k}</th>
                    <td className="py-2 text-right font-semibold">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <h2 className="mt-8 text-xl font-bold">Warunki</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Kaucja", pln(type.depositAmount)],
            ["Patent", type.licenseRequired ? "żeglarz jachtowy" : "niewymagany"],
            ["Przekazanie", "17:00–21:00"],
            ["Zwrot", "08:00–11:00"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-sand p-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
        <h2 className="mt-8 text-xl font-bold">Cennik {SALES_YEAR} (zł za dobę)</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <tbody>
              {periods.map((p) => (
                <tr key={p.code} className="border-b border-line">
                  <td className="py-2">{p.name}</td>
                  <td className="py-2 text-muted">{p.start.slice(8)}.{p.start.slice(5, 7)} – {p.end.slice(8)}.{p.end.slice(5, 7)}</td>
                  <td className="py-2 text-right font-semibold">{pln(p.pricePerNight)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <h2 className="mb-3 text-xl font-bold">Wolne terminy</h2>
        <AvailabilityCalendar slug={slug} people={people} units={units} periods={periods} rules={rules} today={today} months={months} initialIndex={initial} />
      </aside>
    </div>
  );
}
